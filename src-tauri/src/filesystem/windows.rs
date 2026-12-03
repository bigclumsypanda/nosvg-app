use super::{random_temp_name, read_bytes_from_file, TEMP_NAME_ATTEMPTS};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::mem::MaybeUninit;
use std::os::raw::c_void;
use std::os::windows::ffi::{OsStrExt, OsStringExt};
use std::os::windows::fs::{MetadataExt, OpenOptionsExt};
use std::os::windows::io::{AsRawHandle, RawHandle};
use std::path::{Component, Path, PathBuf};
use std::ptr;

const FILE_FLAG_OPEN_REPARSE_POINT: u32 = 0x0020_0000;
const FILE_FLAG_BACKUP_SEMANTICS: u32 = 0x0200_0000;
const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0000_0400;
const GENERIC_READ: u32 = 0x8000_0000;
const GENERIC_WRITE: u32 = 0x4000_0000;
const DELETE_ACCESS: u32 = 0x0001_0000;
const FILE_SHARE_READ: u32 = 0x0000_0001;
const FILE_SHARE_WRITE: u32 = 0x0000_0002;
const FILE_SHARE_DELETE: u32 = 0x0000_0004;
const FILE_RENAME_INFO_CLASS: i32 = 3;
const FILE_DISPOSITION_INFO_CLASS: i32 = 4;

fn invalid_path(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message.into())
}

fn reject_reparse(path: &Path) -> io::Result<()> {
    let metadata = fs::symlink_metadata(path)?;
    if metadata.file_type().is_symlink()
        || metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("refusing symlinked path component {}", path.display()),
        ));
    }
    if !metadata.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::NotADirectory,
            format!("path component is not a directory: {}", path.display()),
        ));
    }
    Ok(())
}

fn final_path(handle: RawHandle) -> io::Result<PathBuf> {
    let mut buffer = vec![0_u16; 512];
    loop {
        // SAFETY: `buffer` is writable UTF-16 storage and the handle is
        let length = unsafe {
            GetFinalPathNameByHandleW(handle, buffer.as_mut_ptr(), buffer.len() as u32, 0)
        };
        if length == 0 {
            return Err(io::Error::last_os_error());
        }
        let length = length as usize;
        if length < buffer.len() - 1 {
            return Ok(std::ffi::OsString::from_wide(&buffer[..length]).into());
        }
        buffer.resize(buffer.len().saturating_mul(2), 0);
    }
}

fn comparable_path(path: &Path) -> String {
    let mut value = path.to_string_lossy().replace('/', "\\");
    if let Some(rest) = value.strip_prefix(r"\\?\UNC\") {
        value = format!(r"\\{rest}");
    } else if let Some(rest) = value.strip_prefix(r"\\?\") {
        value = rest.to_string();
    }
    while value.len() > 3 && value.ends_with('\\') {
        value.pop();
    }
    value.to_ascii_lowercase()
}

fn verify_handle_path(file: &File, expected: &Path) -> io::Result<()> {
    let actual = final_path(file.as_raw_handle())?;
    if comparable_path(&actual) != comparable_path(expected) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            format!(
                "secure access resolved {} instead of authorized {}",
                actual.display(),
                expected.display()
            ),
        ));
    }
    Ok(())
}

fn open_directory_handle(path: &Path, for_write: bool) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options
        .read(true)
        .write(for_write)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS);
    let directory = options.open(path)?;
    let metadata = directory.metadata()?;
    if metadata.file_type().is_symlink()
        || metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("refusing symlinked directory component {}", path.display()),
        ));
    }
    if !metadata.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::NotADirectory,
            format!("path component is not a directory: {}", path.display()),
        ));
    }
    // Check the opened handle, not just the path: closes the race with an intermediate junction changing during resolution.
    verify_handle_path(&directory, path)?;
    Ok(directory)
}

fn ensure_directory_components(path: &Path, for_write: bool) -> io::Result<()> {
    if !path.is_absolute() {
        return Err(invalid_path(
            "secure directory access requires an absolute path",
        ));
    }

    let components: Vec<Component<'_>> = path.components().collect();
    let normal_total = components
        .iter()
        .filter(|component| matches!(**component, Component::Normal(_)))
        .count();
    let mut normal_seen = 0_usize;

    let mut current = PathBuf::new();
    for component in components.iter() {
        match component {
            Component::Prefix(_) | Component::RootDir => current.push(component.as_os_str()),
            Component::CurDir => continue,
            Component::ParentDir => {
                return Err(invalid_path("secure directory access rejects '..'"))
            }
            Component::Normal(name) => {
                normal_seen += 1;
                current.push(name);
                match fs::symlink_metadata(&current) {
                    Ok(_) => reject_reparse(&current)?,
                    Err(error) if error.kind() == io::ErrorKind::NotFound => {
                        if !for_write {
                            return Err(error);
                        }
                        match fs::create_dir(&current) {
                            Ok(()) => {}
                            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
                            Err(error) => return Err(error),
                        }
                    }
                    Err(error) => return Err(error),
                }
                // Open only the target directory for write: ancestors like `C:\Users` are not writable for non-elevated processes.
                let open_for_write = for_write && normal_seen == normal_total;
                let _ = open_directory_handle(&current, open_for_write)?;
            }
        }
    }
    let _ = open_directory_handle(path, for_write)?;
    Ok(())
}

fn open_directory(path: &Path, for_write: bool) -> io::Result<File> {
    ensure_directory_components(path, for_write)?;
    open_directory_handle(path, for_write)
}

fn open_read_file(path: &Path) -> io::Result<File> {
    let parent = path
        .parent()
        .ok_or_else(|| invalid_path("target path has no parent"))?;
    ensure_directory_components(parent, false)?;
    let file = OpenOptions::new()
        .read(true)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)?;
    let metadata = file.metadata()?;
    if metadata.file_type().is_symlink()
        || metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!("refusing symlinked file {}", path.display()),
        ));
    }
    if !metadata.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            format!(
                "secure text read requires a regular file: {}",
                path.display()
            ),
        ));
    }
    verify_handle_path(&file, path)?;
    Ok(file)
}

pub(super) fn read_binary_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    let file = open_read_file(path)?;
    read_bytes_from_file(file, max_bytes)
}

#[repr(C)]
struct FileRenameInfoHeader {
    flags: u32,
    root_directory: RawHandle,
    file_name_length: u32,
    file_name: [u16; 0],
}

#[repr(C)]
struct FileDispositionInfo {
    delete_file: u8,
}

fn file_name_offset() -> usize {
    let header = MaybeUninit::<FileRenameInfoHeader>::uninit();
    let base = header.as_ptr();
    // SAFETY: taking the address of a field does not read the uninitialized
    unsafe { std::ptr::addr_of!((*base).file_name) as usize - base as usize }
}

fn rename_file(file: &File, destination: &Path) -> io::Result<()> {
    // `FileRenameInfo` rejects a non-NULL `RootDirectory` (ERROR_INVALID_PARAMETER): pass the full target path, NULL root.
    let target = destination.as_os_str().encode_wide().collect::<Vec<_>>();
    if target.is_empty() || target.contains(&0) {
        return Err(invalid_path(
            "target file name is empty or contains a NUL byte",
        ));
    }
    let name_bytes = target
        .len()
        .checked_mul(std::mem::size_of::<u16>())
        .ok_or_else(|| invalid_path("target file name is too long"))?;
    let offset = file_name_offset();
    // `FileNameLength` excludes the NUL but the buffer must hold it, or the API reads past it (error 87, garbage last char).
    let total_size = offset
        .checked_add(name_bytes)
        .and_then(|size| size.checked_add(std::mem::size_of::<u16>()))
        .ok_or_else(|| invalid_path("rename information is too large"))?;
    let total_size_u32 =
        u32::try_from(total_size).map_err(|_| invalid_path("rename information is too large"))?;

    let mut header = MaybeUninit::<FileRenameInfoHeader>::zeroed();
    // SAFETY: `header` is zero-initialized and all fields are assigned
    unsafe {
        (*header.as_mut_ptr()).flags = 1;
        (*header.as_mut_ptr()).root_directory = ptr::null_mut();
        (*header.as_mut_ptr()).file_name_length =
            u32::try_from(name_bytes).map_err(|_| invalid_path("target file name is too long"))?;
    }
    let header = unsafe { header.assume_init() };
    let mut info = vec![0_u8; total_size];
    // SAFETY: `info` has at least the exact header prefix and `header` is a
    unsafe {
        ptr::copy_nonoverlapping(
            &header as *const FileRenameInfoHeader as *const u8,
            info.as_mut_ptr(),
            offset,
        );
        ptr::copy_nonoverlapping(
            target.as_ptr() as *const u8,
            info.as_mut_ptr().add(offset),
            name_bytes,
        );
    }

    // SAFETY: `file` is a live handle and `info` remains alive for the
    let result = unsafe {
        SetFileInformationByHandle(
            file.as_raw_handle(),
            FILE_RENAME_INFO_CLASS,
            info.as_ptr() as *const c_void,
            total_size_u32,
        )
    };
    if result == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

fn delete_file_by_handle(file: &File) -> io::Result<()> {
    let info = FileDispositionInfo { delete_file: 1 };
    // SAFETY: `file` is a live handle opened with DELETE access, and `info`
    let result = unsafe {
        SetFileInformationByHandle(
            file.as_raw_handle(),
            FILE_DISPOSITION_INFO_CLASS,
            &info as *const FileDispositionInfo as *const c_void,
            std::mem::size_of::<FileDispositionInfo>() as u32,
        )
    };
    if result == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

#[link(name = "kernel32")]
extern "system" {
    fn GetFinalPathNameByHandleW(
        file: RawHandle,
        file_path: *mut u16,
        file_path_length: u32,
        flags: u32,
    ) -> u32;
    fn SetFileInformationByHandle(
        file: RawHandle,
        file_information_class: i32,
        file_information: *const c_void,
        buffer_size: u32,
    ) -> i32;
}

pub(super) fn atomic_write(path: &Path, data: &[u8]) -> io::Result<()> {
    let parent = path
        .parent()
        .ok_or_else(|| invalid_path("target path has no parent"))?;
    let parent_handle = open_directory(parent, false)?;

    for _ in 0..TEMP_NAME_ATTEMPTS {
        let temp = parent.join(random_temp_name()?);
        let mut file = match OpenOptions::new()
            .read(true)
            .write(true)
            .create_new(true)
            .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE)
            .access_mode(GENERIC_READ | GENERIC_WRITE | DELETE_ACCESS)
            .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
            .open(&temp)
        {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        };

        if let Err(error) = verify_handle_path(&file, &temp) {
            let _ = delete_file_by_handle(&file);
            return Err(error);
        }

        let mut renamed = false;
        let result = (|| {
            file.write_all(data)?;
            file.sync_all()?;
            rename_file(&file, path)?;
            renamed = true;
            let _ = parent_handle.sync_all();
            Ok(())
        })();
        if result.is_err() && !renamed {
            let _ = delete_file_by_handle(&file);
        }
        return result;
    }

    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "could not allocate a unique temporary file name",
    ))
}

pub(super) fn ensure_directory(path: &Path) -> io::Result<()> {
    ensure_directory_components(path, true)
}

pub(super) fn read_directory(path: &Path) -> io::Result<Vec<super::DirectoryEntry>> {
    ensure_directory_components(path, false)?;
    let mut entries = Vec::new();
    for entry in fs::read_dir(path)? {
        let entry = entry?;
        let kind = match entry.file_type()? {
            file_type if file_type.is_symlink() => super::DirectoryEntryKind::Symlink,
            file_type if file_type.is_dir() => super::DirectoryEntryKind::Directory,
            file_type if file_type.is_file() => super::DirectoryEntryKind::File,
            _ => super::DirectoryEntryKind::Other,
        };
        entries.push(super::DirectoryEntry {
            name: entry.file_name(),
            kind,
        });
    }
    Ok(entries)
}

fn reject_symlinked_parent(path: &Path) -> io::Result<()> {
    let parent = path
        .parent()
        .ok_or_else(|| invalid_path("target path has no parent"))?;
    ensure_directory_components(parent, false)
}

pub(super) fn rename(from: &Path, to: &Path) -> io::Result<()> {
    reject_symlinked_parent(from)?;
    reject_symlinked_parent(to)?;
    fs::rename(from, to)
}

pub(super) fn rename_noreplace(from: &Path, to: &Path) -> io::Result<()> {
    reject_symlinked_parent(from)?;
    reject_symlinked_parent(to)?;
    if fs::symlink_metadata(to).is_ok() {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "rename target already exists",
        ));
    }
    fs::rename(from, to)
}

pub(super) fn remove_file(path: &Path) -> io::Result<()> {
    reject_symlinked_parent(path)?;
    fs::remove_file(path)
}
