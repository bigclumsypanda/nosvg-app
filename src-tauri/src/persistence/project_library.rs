use std::collections::HashSet;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const LIBRARY_FOLDER: &str = "NoSVG";
pub const APP_DATA_LIBRARY_FOLDER: &str = "projects";
pub const UNTITLED_STEM: &str = "Untitled project";
const MAX_STEM_CHARS: usize = 120;
const MAX_ATTEMPTS: u32 = 10_000;
const RESERVED_NAMES: [&str; 22] = [
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

pub fn choose_library_dir(
    documents: Option<&Path>,
    app_data: Option<&Path>,
    ensure: &dyn Fn(&Path) -> io::Result<()>,
) -> Option<PathBuf> {
    let candidates = [
        documents.map(|dir| dir.join(LIBRARY_FOLDER)),
        app_data.map(|dir| dir.join(APP_DATA_LIBRARY_FOLDER)),
    ];

    candidates
        .into_iter()
        .flatten()
        .find(|dir| ensure(dir).is_ok())
}

pub fn file_stem_for(name: &str) -> String {
    let replaced: String = name
        .chars()
        .map(|character| match character {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => ' ',
            control if control.is_control() => ' ',
            other => other,
        })
        .collect();
    let collapsed = replaced.split_whitespace().collect::<Vec<_>>().join(" ");
    let cut: String = collapsed.chars().take(MAX_STEM_CHARS).collect();
    let trimmed = cut
        .trim_start_matches('.')
        .trim_end_matches(['.', ' '])
        .trim()
        .to_string();

    if trimmed.is_empty() {
        return UNTITLED_STEM.to_string();
    }

    let device = trimmed.split('.').next().unwrap_or_default();

    if RESERVED_NAMES
        .iter()
        .any(|reserved| reserved.eq_ignore_ascii_case(device.trim()))
    {
        return format!("{trimmed} project");
    }

    trimmed
}

pub fn first_free_path(dir: &Path, stem: &str, taken: &dyn Fn(&Path) -> bool) -> Option<PathBuf> {
    (1..=MAX_ATTEMPTS)
        .map(|number| {
            let name = if number == 1 {
                format!("{stem}.nosvg")
            } else {
                format!("{stem} {number}.nosvg")
            };
            dir.join(name)
        })
        .find(|candidate| !taken(candidate))
}

#[derive(Default)]
pub struct ProjectLibrary {
    reserved: Mutex<HashSet<String>>,
}

impl ProjectLibrary {
    // Names compare without case on every system (Windows, macOS, sync clients); paths handed out this session stay taken.
    pub fn reserve(&self, dir: &Path, name: &str) -> io::Result<PathBuf> {
        let mut reserved = self
            .reserved
            .lock()
            .map_err(|_| io::Error::other("the project library lock is poisoned"))?;
        let key = |path: &Path| path.to_string_lossy().to_lowercase();
        let existing: HashSet<String> = std::fs::read_dir(dir)?
            .filter_map(|entry| entry.ok())
            .map(|entry| key(&dir.join(entry.file_name())))
            .collect();

        let path = first_free_path(dir, &file_stem_for(name), &|candidate| {
            existing.contains(&key(candidate)) || reserved.contains(&key(candidate))
        })
        .ok_or_else(|| io::Error::other("no free project name is left in the library"))?;

        reserved.insert(key(&path));

        Ok(path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(label: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("nosvg-library-{label}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    #[test]
    fn file_stems_hold_on_every_file_system() {
        assert_eq!(file_stem_for("Cozy Village"), "Cozy Village");
        assert_eq!(file_stem_for("a/b:c*d?"), "a b c d");
        assert_eq!(file_stem_for("  ..hidden.  "), "hidden");
        assert_eq!(file_stem_for("CON"), "CON project");
        assert_eq!(file_stem_for("nul.txt"), "nul.txt project");
        assert_eq!(file_stem_for("\u{0}\t "), UNTITLED_STEM);
        assert_eq!(
            file_stem_for(&"x".repeat(300)).chars().count(),
            MAX_STEM_CHARS
        );
    }

    #[test]
    fn taken_names_get_the_next_number() {
        let dir = temp_dir("numbers");
        let library = ProjectLibrary::default();
        std::fs::write(dir.join("Poster.nosvg"), b"").expect("existing file");

        let second = library.reserve(&dir, "Poster").expect("reserve");
        let third = library.reserve(&dir, "poster").expect("reserve");

        assert_eq!(second, dir.join("Poster 2.nosvg"));
        assert_eq!(third, dir.join("poster 3.nosvg"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_library_falls_back_to_app_data_without_documents() {
        let documents = PathBuf::from("/documents");
        let app_data = PathBuf::from("/app-data");
        let refuse_documents = |dir: &Path| {
            if dir.starts_with("/documents") {
                Err(io::Error::other("read-only"))
            } else {
                Ok(())
            }
        };

        assert_eq!(
            choose_library_dir(Some(&documents), Some(&app_data), &|_| Ok(())),
            Some(documents.join(LIBRARY_FOLDER))
        );
        assert_eq!(
            choose_library_dir(Some(&documents), Some(&app_data), &refuse_documents),
            Some(app_data.join(APP_DATA_LIBRARY_FOLDER))
        );
        assert_eq!(choose_library_dir(None, None, &|_| Ok(())), None);
    }
}
