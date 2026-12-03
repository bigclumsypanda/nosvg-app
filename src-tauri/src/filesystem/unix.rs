use super::{random_temp_name, read_bytes_from_file, TEMP_NAME_ATTEMPTS};
use std::ffi::{CString, OsStr};
use std::fs::File;
use std::io::{self, Write};
use std::os::fd::{AsRawFd, FromRawFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::path::{Component, Path};

const DIRECTORY_FLAGS: i32 =
    libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC;
const READ_FLAGS: i32 = libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC;
const TEMP_FLAGS: i32 =
    libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC;

fn invalid_path(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message.into())
}

fn component_name(component: &OsStr) -> io::Result<CString> {
    CString::new(component.as_bytes())
        .map_err(|_| invalid_path("path component contains a NUL byte"))
}

fn file_from_fd(fd: RawFd) -> File {
    // SAFETY: callers only pass file descriptors returned by a successful
    unsafe { File::from_raw_fd(fd) }
}

fn open_root_directory() -> io::Result<File> {
    let root = CString::new("/").expect("literal root has no NUL");
    // SAFETY: `root` is a valid NUL-terminated path and the flags are
    let fd = unsafe { libc::open(root.as_ptr(), DIRECTORY_FLAGS, 0) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

fn open_at(parent: RawFd, name: &OsStr, flags: i32, mode: libc::mode_t) -> io::Result<File> {
    let name = component_name(name)?;
    // SAFETY: `parent` is an open directory descriptor owned by a live
    let fd = unsafe { libc::openat(parent, name.as_ptr(), flags, mode as libc::c_uint) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

pub(super) fn open_directory(path: &Path, create_missing: bool) -> io::Result<File> {
    if !path.is_absolute() {
        return Err(invalid_path(
            "secure directory access requires an absolute path",
        ));
    }

    let mut directory = open_root_directory()?;
    for component in path.components() {
        let name = match component {
            Component::RootDir | Component::CurDir => continue,
            Component::Normal(name) => name,
            Component::ParentDir => {
                return Err(invalid_path("secure directory access rejects '..'"))
            }
            Component::Prefix(_) => return Err(invalid_path("unsupported path prefix")),
        };

        let next = match open_at(directory.as_raw_fd(), name, DIRECTORY_FLAGS, 0) {
            Ok(next) => next,
            Err(error) if create_missing && error.kind() == io::ErrorKind::NotFound => {
                let name_c = component_name(name)?;
                // SAFETY: the parent descriptor is open and `name` is a
                let result =
                    unsafe { libc::mkdirat(directory.as_raw_fd(), name_c.as_ptr(), 0o700) };
                if result < 0 {
                    let mkdir_error = io::Error::last_os_error();
                    if mkdir_error.kind() != io::ErrorKind::AlreadyExists {
                        return Err(mkdir_error);
                    }
                }
                open_at(directory.as_raw_fd(), name, DIRECTORY_FLAGS, 0)?
            }
            Err(error) => return Err(error),
        };
        directory = next;
    }
    Ok(directory)
}

fn parent_directory(path: &Path, create_missing: bool) -> io::Result<(File, CString)> {
    let name = path
        .file_name()
        .ok_or_else(|| invalid_path("target path has no file name"))?;
    let parent = path.parent().unwrap_or_else(|| Path::new("/"));
    let directory = open_directory(parent, create_missing)?;
    Ok((directory, component_name(name)?))
}

fn open_read_file(path: &Path) -> io::Result<File> {
    let (directory, name) = parent_directory(path, false)?;
    // SAFETY: `directory` remains alive while openat resolves the final
    let fd = unsafe { libc::openat(directory.as_raw_fd(), name.as_ptr(), READ_FLAGS, 0) };
    if fd < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(file_from_fd(fd))
    }
}

pub(super) fn create_temp_file(parent: &File, name: &OsStr) -> io::Result<File> {
    open_at(parent.as_raw_fd(), name, TEMP_FLAGS, 0o600)
}

fn unlink_temp(parent: &File, name: &CString) {
    // SAFETY: `parent` is an open directory and `name` is a valid child
    unsafe {
        libc::unlinkat(parent.as_raw_fd(), name.as_ptr(), 0);
    }
}

fn rename_temp(parent: &File, temp: &CString, target: &CString) -> io::Result<()> {
    // SAFETY: both names are child components of the same open directory;
    let result = unsafe {
        libc::renameat(
            parent.as_raw_fd(),
            temp.as_ptr(),
            parent.as_raw_fd(),
            target.as_ptr(),
        )
    };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }

    // SAFETY: `parent` is an open directory descriptor.
    let result = unsafe { libc::fsync(parent.as_raw_fd()) };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

pub(super) fn read_binary_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    let file = open_read_file(path)?;
    read_bytes_from_file(file, max_bytes)
}

pub(super) fn atomic_write(path: &Path, data: &[u8]) -> io::Result<()> {
    // A vanished parent must fail (not_found), never be silently recreated over a deleted project.
    let (parent, target) = parent_directory(path, false)?;

    for _ in 0..TEMP_NAME_ATTEMPTS {
        let temp = random_temp_name()?;
        let temp_os = OsStr::new(&temp);
        let temp_name = component_name(temp_os)?;
        let mut file = match create_temp_file(&parent, temp_os) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        };

        let result = (|| {
            file.write_all(data)?;
            file.sync_all()?;
            drop(file);
            rename_temp(&parent, &temp_name, &target)
        })();

        if result.is_err() {
            unlink_temp(&parent, &temp_name);
        }
        return result;
    }

    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "could not allocate a unique temporary file name",
    ))
}

pub(super) fn ensure_directory(path: &Path) -> io::Result<()> {
    open_directory(path, true).map(|_| ())
}

fn entry_kind(mode: libc::mode_t) -> super::DirectoryEntryKind {
    match mode & libc::S_IFMT {
        libc::S_IFREG => super::DirectoryEntryKind::File,
        libc::S_IFDIR => super::DirectoryEntryKind::Directory,
        libc::S_IFLNK => super::DirectoryEntryKind::Symlink,
        _ => super::DirectoryEntryKind::Other,
    }
}

fn with_directory_stream<T>(
    directory: &File,
    body: impl FnOnce(*mut libc::DIR) -> T,
) -> io::Result<T> {
    // SAFETY: `dup` returns a fresh descriptor owned by the caller.
    let duplicated = unsafe { libc::dup(directory.as_raw_fd()) };
    if duplicated < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: `duplicated` is a fresh directory descriptor; fdopendir takes
    let stream = unsafe { libc::fdopendir(duplicated) };
    if stream.is_null() {
        let error = io::Error::last_os_error();
        // SAFETY: fdopendir failed, so ownership of `duplicated` stays with
        unsafe { libc::close(duplicated) };
        return Err(error);
    }
    let result = body(stream);
    // SAFETY: `stream` is live and owns the duplicated descriptor; closing
    unsafe { libc::closedir(stream) };
    Ok(result)
}

fn visit_directory_entries(
    directory: &File,
    mut visit: impl FnMut(&CString, super::DirectoryEntryKind) -> io::Result<()>,
) -> io::Result<()> {
    with_directory_stream(directory, |stream| {
        loop {
            // SAFETY: `stream` is a live directory stream.
            let entry = unsafe { libc::readdir(stream) };
            if entry.is_null() {
                break;
            }
            // SAFETY: readdir returned a live entry whose `d_name` is a
            let name_bytes =
                unsafe { std::ffi::CStr::from_ptr((*entry).d_name.as_ptr()) }.to_bytes();
            if name_bytes == b"." || name_bytes == b".." {
                continue;
            }
            let name = CString::new(name_bytes)
                .map_err(|_| invalid_path("directory entry name contains a NUL byte"))?;
            // SAFETY: `directory` is open and `name` is a valid child name.
            let mut stat = std::mem::MaybeUninit::<libc::stat>::uninit();
            let result = unsafe {
                libc::fstatat(
                    directory.as_raw_fd(),
                    name.as_ptr(),
                    stat.as_mut_ptr(),
                    libc::AT_SYMLINK_NOFOLLOW,
                )
            };
            if result < 0 {
                return Err(io::Error::last_os_error());
            }
            // SAFETY: fstatat succeeded, so `stat` is initialized.
            let kind = entry_kind(unsafe { stat.assume_init() }.st_mode);
            visit(&name, kind)?;
        }
        Ok(())
    })?
}

pub(super) fn read_directory(path: &Path) -> io::Result<Vec<super::DirectoryEntry>> {
    let directory = open_directory(path, false)?;
    let mut entries = Vec::new();
    visit_directory_entries(&directory, |name, kind| {
        entries.push(super::DirectoryEntry {
            name: OsStr::from_bytes(name.as_bytes()).to_owned(),
            kind,
        });
        Ok(())
    })?;
    Ok(entries)
}

pub(super) fn rename(from: &Path, to: &Path) -> io::Result<()> {
    let (from_parent, from_name) = parent_directory(from, false)?;
    let (to_parent, to_name) = parent_directory(to, false)?;
    // SAFETY: both parent descriptors are open, and both names are valid
    let result = unsafe {
        libc::renameat(
            from_parent.as_raw_fd(),
            from_name.as_ptr(),
            to_parent.as_raw_fd(),
            to_name.as_ptr(),
        )
    };
    if result < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub(super) fn rename_noreplace(from: &Path, to: &Path) -> io::Result<()> {
    let (from_parent, from_name) = parent_directory(from, false)?;
    let (to_parent, to_name) = parent_directory(to, false)?;
    #[cfg(target_os = "linux")]
    {
        // SAFETY: both parent descriptors are open and both names are valid
        let result = unsafe {
            libc::renameat2(
                from_parent.as_raw_fd(),
                from_name.as_ptr(),
                to_parent.as_raw_fd(),
                to_name.as_ptr(),
                libc::RENAME_NOREPLACE,
            )
        };
        if result < 0 {
            let error = io::Error::last_os_error();
            if error.raw_os_error() == Some(libc::ENOSYS) {
                return rename_noreplace_fallback(&from_parent, &from_name, &to_parent, &to_name);
            }
            return Err(error);
        }
        Ok(())
    }
    #[cfg(not(target_os = "linux"))]
    {
        rename_noreplace_fallback(&from_parent, &from_name, &to_parent, &to_name)
    }
}

#[cfg(unix)]
fn rename_noreplace_fallback(
    from_parent: &File,
    from_name: &std::ffi::CString,
    to_parent: &File,
    to_name: &std::ffi::CString,
) -> io::Result<()> {
    use std::os::fd::AsRawFd;
    let exists = unsafe {
        libc::faccessat(
            to_parent.as_raw_fd(),
            to_name.as_ptr(),
            libc::F_OK,
            libc::AT_SYMLINK_NOFOLLOW,
        )
    };
    if exists == 0 {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "rename target already exists",
        ));
    }
    // SAFETY: both parent descriptors are open and both names are valid
    let result = unsafe {
        libc::renameat(
            from_parent.as_raw_fd(),
            from_name.as_ptr(),
            to_parent.as_raw_fd(),
            to_name.as_ptr(),
        )
    };
    if result < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub(super) fn remove_file(path: &Path) -> io::Result<()> {
    let (parent, name) = parent_directory(path, false)?;
    // SAFETY: the parent descriptor is open and `name` is a valid child
    let result = unsafe { libc::unlinkat(parent.as_raw_fd(), name.as_ptr(), 0) };
    if result < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}
