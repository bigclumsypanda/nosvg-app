use std::collections::{BTreeMap, HashSet};
use std::io::{Cursor, Read};

use serde::{Deserialize, Serialize};
use zip::read::ZipArchive;

use crate::format::error::OpenError;

use super::file_types::{is_sha256, sha256_hex, type_for_extension, type_for_media};

pub const FILES_INDEX_ENTRY: &str = "files/index.json";
pub const FILES_PREFIX: &str = "files/";

pub const MAX_WORKSPACE_FILES: usize = 256;
pub const MAX_WORKSPACE_FILE_BYTES: u64 = 16 * 1024 * 1024;
pub const MAX_WORKSPACE_FILES_TOTAL: u64 = 192 * 1024 * 1024;
pub const MAX_WORKSPACE_FILE_NAME_CHARS: usize = 128;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WorkspaceFileRecord {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub media_type: String,
    pub size: u64,
    pub sha256: String,
    pub added_at: String,
}

impl WorkspaceFileRecord {
    pub fn entry_file(&self) -> String {
        let extension =
            type_for_media(&self.media_type).map_or("bin", |file_type| file_type.extension);

        format!("{}.{extension}", self.sha256)
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ProjectFileEntries {
    pub index: Option<String>,
    pub blobs: BTreeMap<String, Vec<u8>>,
}

impl ProjectFileEntries {
    pub fn is_empty(&self) -> bool {
        self.index.is_none() && self.blobs.is_empty()
    }
}

pub fn is_file_blob_name(file: &str) -> bool {
    let Some((hash, extension)) = file.split_once('.') else {
        return false;
    };

    is_sha256(hash) && type_for_extension(extension).is_some()
}

pub fn parse_files_index(text: &str) -> Result<Vec<WorkspaceFileRecord>, OpenError> {
    let records: Vec<WorkspaceFileRecord> = serde_json::from_str(text).map_err(|error| {
        OpenError::schema_issue(
            FILES_INDEX_ENTRY,
            format!("file index is not valid: {error}"),
        )
    })?;

    if records.len() > MAX_WORKSPACE_FILES {
        return Err(issue(format!(
            "a project holds at most {MAX_WORKSPACE_FILES} files"
        )));
    }

    let mut ids = HashSet::new();
    let mut names = HashSet::new();
    let mut hashes = HashSet::new();
    let mut total: u64 = 0;

    for record in &records {
        validate_record(record)?;

        if !ids.insert(record.id.as_str()) {
            return Err(issue(format!("duplicate file id '{}'", record.id)));
        }
        if !names.insert(record.name.to_lowercase()) {
            return Err(issue(format!("duplicate file name '{}'", record.name)));
        }
        if !hashes.insert(record.sha256.as_str()) {
            return Err(issue(format!(
                "file '{}' repeats the content of another file",
                record.id
            )));
        }

        total = total.saturating_add(record.size);
    }

    if total > MAX_WORKSPACE_FILES_TOTAL {
        return Err(issue("the project's files exceed the total size limit"));
    }

    Ok(records)
}

pub fn validate_file_entries(entries: &ProjectFileEntries) -> Result<(), OpenError> {
    let Some(index) = &entries.index else {
        if entries.blobs.is_empty() {
            return Ok(());
        }

        return Err(OpenError::invalid_archive(format!(
            "file entries without {FILES_INDEX_ENTRY}"
        )));
    };

    let records = parse_files_index(index)?;
    let declared: BTreeMap<String, &WorkspaceFileRecord> = records
        .iter()
        .map(|record| (record.entry_file(), record))
        .collect();

    for (file, bytes) in &entries.blobs {
        let Some(record) = declared.get(file) else {
            return Err(OpenError::invalid_archive(format!(
                "file entry '{FILES_PREFIX}{file}' is not declared in {FILES_INDEX_ENTRY}"
            )));
        };

        if !blob_matches(record, bytes) {
            return Err(OpenError::invalid_archive(format!(
                "file entry '{FILES_PREFIX}{file}' does not match its declared size, hash or type"
            )));
        }
    }

    Ok(())
}

pub fn blob_matches(record: &WorkspaceFileRecord, bytes: &[u8]) -> bool {
    let typed =
        type_for_media(&record.media_type).is_some_and(|file_type| file_type.matches(bytes));

    typed && bytes.len() as u64 == record.size && sha256_hex(bytes) == record.sha256
}

pub fn read_container_blob(container: &[u8], record: &WorkspaceFileRecord) -> Option<Vec<u8>> {
    let mut archive = ZipArchive::new(Cursor::new(container)).ok()?;
    let entry = archive
        .by_name(&format!("{FILES_PREFIX}{}", record.entry_file()))
        .ok()?;
    let mut bytes = Vec::new();

    entry
        .take(MAX_WORKSPACE_FILE_BYTES + 1)
        .read_to_end(&mut bytes)
        .ok()?;

    blob_matches(record, &bytes).then_some(bytes)
}

fn validate_record(record: &WorkspaceFileRecord) -> Result<(), OpenError> {
    let Some(file_type) = type_for_media(&record.media_type) else {
        return Err(issue(format!(
            "file '{}' has an unsupported type '{}'",
            record.id, record.media_type
        )));
    };

    if !is_file_id(&record.id, &record.sha256) {
        return Err(issue(format!("'{}' is not a file id", record.id)));
    }
    if !is_file_name(&record.name) || !file_type.names(&record.name) {
        return Err(issue(format!(
            "file '{}' has an invalid name for its type",
            record.id
        )));
    }
    if record.size == 0 || record.size > MAX_WORKSPACE_FILE_BYTES {
        return Err(issue(format!(
            "file '{}' is empty or larger than the file size limit",
            record.id
        )));
    }
    if !is_sha256(&record.sha256) {
        return Err(issue(format!("file '{}' has an invalid hash", record.id)));
    }
    if record.added_at.trim().is_empty() {
        return Err(issue(format!("file '{}' has no added date", record.id)));
    }

    Ok(())
}

// The id derives from the file's own SHA-256, so an id is never handed to other content.
fn is_file_id(id: &str, sha256: &str) -> bool {
    let Some(digest) = id.strip_prefix('f') else {
        return false;
    };

    (12..=64).contains(&digest.len())
        && digest
            .chars()
            .all(|c| c.is_ascii_digit() || ('a'..='f').contains(&c))
        && sha256.starts_with(digest)
}

fn is_file_name(name: &str) -> bool {
    let length = name.chars().count();

    (1..=MAX_WORKSPACE_FILE_NAME_CHARS).contains(&length)
        && name.trim() == name
        && !name.starts_with('.')
        && !name.contains(['/', '\\'])
        && !name.chars().any(char::is_control)
}

fn issue(message: impl Into<String>) -> OpenError {
    OpenError::schema_issue(FILES_INDEX_ENTRY, message)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\nbody";

    fn record(name: &str, bytes: &[u8]) -> WorkspaceFileRecord {
        let sha256 = sha256_hex(bytes);

        WorkspaceFileRecord {
            id: format!("f{}", &sha256[..12]),
            name: name.into(),
            media_type: "image/png".into(),
            size: bytes.len() as u64,
            sha256,
            added_at: "2026-10-16T00:00:00Z".into(),
        }
    }

    fn entries(records: &[WorkspaceFileRecord], blobs: &[(String, Vec<u8>)]) -> ProjectFileEntries {
        ProjectFileEntries {
            index: Some(serde_json::to_string(records).expect("index")),
            blobs: blobs.iter().cloned().collect(),
        }
    }

    #[test]
    fn accepts_declared_files_and_files_declared_but_absent() {
        let mood = record("Mood.png", PNG);
        let absent = record("Other.png", b"\x89PNG\r\n\x1a\nother");

        assert!(validate_file_entries(&entries(
            &[mood.clone(), absent],
            &[(mood.entry_file(), PNG.to_vec())]
        ))
        .is_ok());
        assert!(validate_file_entries(&ProjectFileEntries::default()).is_ok());
    }

    #[test]
    fn rejects_undeclared_tampered_and_mistyped_files() {
        let mood = record("Mood.png", PNG);
        let orphan = ProjectFileEntries {
            index: None,
            blobs: [(mood.entry_file(), PNG.to_vec())].into(),
        };
        let tampered = entries(
            std::slice::from_ref(&mood),
            &[(mood.entry_file(), b"\x89PNG\r\n\x1a\nbodx".to_vec())],
        );
        let undeclared = entries(&[], &[(mood.entry_file(), PNG.to_vec())]);

        assert!(validate_file_entries(&orphan).is_err());
        assert!(validate_file_entries(&tampered).is_err());
        assert!(validate_file_entries(&undeclared).is_err());
    }

    #[test]
    fn rejects_malformed_indexes() {
        let mood = record("Mood.png", PNG);
        let index =
            |records: &[WorkspaceFileRecord]| serde_json::to_string(records).expect("index");

        assert!(parse_files_index(&index(&[
            mood.clone(),
            record("MOOD.png", b"\x89PNG\r\n\x1a\n2")
        ]))
        .is_err());
        assert!(parse_files_index(&index(&[mood.clone(), record("Copy.png", PNG)])).is_err());
        assert!(parse_files_index(&index(&[WorkspaceFileRecord {
            id: "f1".into(),
            ..mood.clone()
        }]))
        .is_err());
        assert!(parse_files_index(&index(&[WorkspaceFileRecord {
            id: "f000000000000".into(),
            ..mood.clone()
        }]))
        .is_err());
        assert!(parse_files_index(&index(&[record("a.jpg", PNG)])).is_err());
        assert!(parse_files_index(&index(&[record("../a.png", PNG)])).is_err());
        assert!(parse_files_index(r#"[{"id":"f1","name":"a.png","type":"image/png","size":1,"sha256":"x","addedAt":"t","extra":1}]"#).is_err());
        assert_eq!(parse_files_index(&index(&[mood])).expect("valid").len(), 1);
    }

    #[test]
    fn blob_names_are_hash_and_canonical_extension() {
        let hash = sha256_hex(PNG);

        assert!(is_file_blob_name(&format!("{hash}.png")));
        assert!(!is_file_blob_name(&format!("{hash}.jpeg")));
        assert!(!is_file_blob_name("index.png"));
    }
}
