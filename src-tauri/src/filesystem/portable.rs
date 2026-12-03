use super::{random_temp_name, read_bytes_from_file, TEMP_NAME_ATTEMPTS};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::Path;

fn open_read_file(path: &Path) -> io::Result<File> {
    OpenOptions::new().read(true).open(path)
}

pub(super) fn read_binary_file(path: &Path, max_bytes: Option<u64>) -> io::Result<(Vec<u8>, u64)> {
    let file = open_read_file(path)?;
    read_bytes_from_file(file, max_bytes)
}

pub(super) fn atomic_write(path: &Path, data: &[u8]) -> io::Result<()> {
    let parent = path
        .parent()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "target path has no parent"))?;
    if !parent.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            format!(
                "target parent directory does not exist: {}",
                parent.display()
            ),
        ));
    }
    for _ in 0..TEMP_NAME_ATTEMPTS {
        let temp = parent.join(random_temp_name()?);
        let mut file = match OpenOptions::new().write(true).create_new(true).open(&temp) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        };
        let result = (|| {
            file.write_all(data)?;
            file.sync_all()?;
            drop(file);
            fs::rename(&temp, path)
        })();
        if result.is_err() {
            let _ = fs::remove_file(&temp);
        }
        return result;
    }
    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "could not allocate a unique temporary file name",
    ))
}

pub(super) fn ensure_directory(path: &Path) -> io::Result<()> {
    fs::create_dir_all(path)
}

pub(super) fn read_directory(path: &Path) -> io::Result<Vec<super::DirectoryEntry>> {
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

pub(super) fn rename(from: &Path, to: &Path) -> io::Result<()> {
    fs::rename(from, to)
}

pub(super) fn rename_noreplace(from: &Path, to: &Path) -> io::Result<()> {
    if fs::symlink_metadata(to).is_ok() {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "rename target already exists",
        ));
    }
    fs::rename(from, to)
}

pub(super) fn remove_file(path: &Path) -> io::Result<()> {
    fs::remove_file(path)
}
