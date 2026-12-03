use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, SystemTime};

use serde::Serialize;

use crate::filesystem::{atomic_write, ensure_directory, read_binary_file};
use crate::format::project::file_types::{is_sha256, sha256_hex, type_for_name};
use crate::format::project::files::{MAX_WORKSPACE_FILE_BYTES, MAX_WORKSPACE_FILE_NAME_CHARS};

const UNUSED_FOR: Duration = Duration::from_secs(60 * 24 * 3600);

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredWorkspaceFile {
    pub name: String,
    pub media_type: String,
    pub size: u64,
    pub sha256: String,
}

pub trait WorkspaceBlobs {
    fn read(&self, sha256: &str) -> Result<Vec<u8>, String>;
    fn put(&self, sha256: &str, bytes: &[u8]) -> Result<(), String>;
}

pub struct WorkspaceFileStore {
    dir: PathBuf,
}

static STORE: OnceLock<Arc<WorkspaceFileStore>> = OnceLock::new();

pub fn init_workspace_file_store(data_dir: &Path) {
    let store = Arc::new(WorkspaceFileStore::new(data_dir));

    if STORE.set(store.clone()).is_ok() {
        std::thread::spawn(move || store.prune(UNUSED_FOR));
    }
}

pub fn workspace_file_store() -> Option<Arc<WorkspaceFileStore>> {
    STORE.get().cloned()
}

impl WorkspaceFileStore {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            dir: data_dir.join("project-files"),
        }
    }

    pub fn import(&self, name: &str, bytes: &[u8]) -> Result<StoredWorkspaceFile, String> {
        let name = display_name(name);
        let file_type = type_for_name(&name)
            .ok_or_else(|| format!("{name}: this file type is not supported"))?;

        if bytes.is_empty() {
            return Err(format!("{name}: the file is empty"));
        }
        if bytes.len() as u64 > MAX_WORKSPACE_FILE_BYTES {
            return Err(format!(
                "{name}: files up to {} MB can be added",
                MAX_WORKSPACE_FILE_BYTES / (1024 * 1024)
            ));
        }
        if !file_type.matches(bytes) {
            return Err(format!(
                "{name}: the content is not a .{} file",
                file_type.extension
            ));
        }

        let sha256 = sha256_hex(bytes);

        self.put(&sha256, bytes)?;

        Ok(StoredWorkspaceFile {
            name,
            media_type: file_type.media_type.to_string(),
            size: bytes.len() as u64,
            sha256,
        })
    }

    pub fn path(&self, sha256: &str) -> Option<PathBuf> {
        is_sha256(sha256).then(|| self.dir.join(sha256))
    }

    pub fn prune(&self, age: Duration) {
        let cutoff = SystemTime::now()
            .checked_sub(age)
            .unwrap_or(SystemTime::UNIX_EPOCH);
        let old = |path: &Path| {
            std::fs::metadata(path)
                .and_then(|metadata| metadata.modified())
                .is_ok_and(|modified| modified < cutoff)
        };

        if let Ok(entries) = std::fs::read_dir(&self.dir) {
            for entry in entries.flatten() {
                if entry.path().is_file() && old(&entry.path()) {
                    let _ = std::fs::remove_file(entry.path());
                }
            }
        }

        if let Ok(entries) = std::fs::read_dir(self.dir.join("derived")) {
            for entry in entries.flatten() {
                let orphan = !self.dir.join(entry.file_name()).is_file();

                if orphan || old(&entry.path()) {
                    let _ = std::fs::remove_dir_all(entry.path());
                }
            }
        }
    }

    fn touch(path: &Path) {
        if let Ok(file) = std::fs::File::options().write(true).open(path) {
            let _ = file.set_modified(SystemTime::now());
        }
    }
}

impl WorkspaceBlobs for WorkspaceFileStore {
    fn read(&self, sha256: &str) -> Result<Vec<u8>, String> {
        let path = self
            .path(sha256)
            .ok_or_else(|| format!("`{sha256}` is not a file hash"))?;
        let (bytes, _) = read_binary_file(&path, Some(MAX_WORKSPACE_FILE_BYTES))
            .map_err(|_| format!("file {sha256} is not on this computer"))?;

        if sha256_hex(&bytes) != sha256 {
            return Err(format!("file {sha256} on this computer is damaged"));
        }

        Self::touch(&path);

        Ok(bytes)
    }

    fn put(&self, sha256: &str, bytes: &[u8]) -> Result<(), String> {
        let path = self
            .path(sha256)
            .ok_or_else(|| format!("`{sha256}` is not a file hash"))?;
        let held = std::fs::metadata(&path)
            .is_ok_and(|metadata| metadata.len() == bytes.len() as u64)
            && read_binary_file(&path, Some(MAX_WORKSPACE_FILE_BYTES))
                .is_ok_and(|(stored, _)| sha256_hex(&stored) == sha256);

        if held {
            Self::touch(&path);

            return Ok(());
        }

        ensure_directory(&self.dir).map_err(|error| error.to_string())?;
        atomic_write(&path, bytes).map_err(|error| error.to_string())
    }
}

fn display_name(name: &str) -> String {
    let base = name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or(name)
        .trim()
        .trim_start_matches('.');
    let clean: String = base.chars().filter(|c| !c.is_control()).collect();

    if clean.chars().count() <= MAX_WORKSPACE_FILE_NAME_CHARS {
        return clean;
    }

    let (stem, extension) = clean.rsplit_once('.').unwrap_or((&clean, ""));
    let keep = (MAX_WORKSPACE_FILE_NAME_CHARS - 1).saturating_sub(extension.chars().count());

    format!(
        "{}.{extension}",
        stem.chars().take(keep).collect::<String>()
    )
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub(crate) struct Scratch(pub PathBuf);

    impl Scratch {
        pub(crate) fn new(name: &str) -> Self {
            let nanos = SystemTime::now()
                .duration_since(SystemTime::UNIX_EPOCH)
                .map_or(0, |elapsed| elapsed.as_nanos());
            let dir = std::env::temp_dir().join(format!(
                "nosvg-project-files-{name}-{}-{nanos}",
                std::process::id()
            ));

            std::fs::create_dir_all(&dir).expect("scratch");

            Self(dir)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn imports_by_content_and_reads_back_what_it_stored() {
        let folder = Scratch::new("import");
        let store = WorkspaceFileStore::new(&folder.0);
        let png = b"\x89PNG\r\n\x1a\nbody".to_vec();
        let stored = store.import("/home/me/.Moodboard.PNG", &png).expect("png");

        assert_eq!(stored.name, "Moodboard.PNG");
        assert_eq!(stored.media_type, "image/png");
        assert_eq!(store.read(&stored.sha256).expect("read"), png);
        assert!(store.import("brief.pdf", b"not a pdf").is_err());
        assert!(store.import("logo.svg", b"<html/>").is_err());
        assert!(store.import("empty.txt", b"").is_err());
        assert!(store.read(&"0".repeat(64)).is_err());
    }

    #[test]
    fn refuses_a_damaged_copy() {
        let folder = Scratch::new("damaged");
        let store = WorkspaceFileStore::new(&folder.0);
        let stored = store.import("notes.md", "# Brief".as_bytes()).expect("md");

        std::fs::write(store.path(&stored.sha256).expect("path"), "# Brie!").expect("damage");

        assert!(store.read(&stored.sha256).is_err());
    }

    #[test]
    fn prunes_only_what_nothing_touched() {
        let folder = Scratch::new("prune");
        let store = WorkspaceFileStore::new(&folder.0);
        let stored = store.import("notes.md", "# Brief".as_bytes()).expect("md");

        store.prune(Duration::from_secs(3600));
        assert!(store.read(&stored.sha256).is_ok());

        store.prune(Duration::ZERO);
        assert!(store.read(&stored.sha256).is_err());
    }

    #[test]
    fn display_names_keep_their_extension_within_the_limit() {
        let long = format!("{}.png", "a".repeat(300));

        assert_eq!(
            display_name(&long).chars().count(),
            MAX_WORKSPACE_FILE_NAME_CHARS
        );
        assert!(display_name(&long).ends_with(".png"));
        assert_eq!(display_name("C:\\Users\\me\\Logo.svg"), "Logo.svg");
    }
}
