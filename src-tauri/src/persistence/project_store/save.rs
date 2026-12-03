use std::cell::OnceCell;
use std::collections::BTreeMap;
use std::path::Path;

use crate::filesystem::read_binary_file;
use crate::format::manifest::Manifest;
use crate::format::project::files::{
    blob_matches, parse_files_index, read_container_blob, ProjectFileEntries,
};
use crate::format::project::manifest::{parse_manifest_value, PROJECT_FORMAT_VERSION};
use crate::format::project::migrate::lowest_format_version;
use crate::format::project::open::{open_project, peek_format_version};
use crate::format::project::write::write_project;
use crate::format::svg::parse_artwork;
use crate::format::MAX_PROJECT_ARCHIVE_BYTES;
use crate::persistence::document_store::{CommitFn, DocumentStoreError};
use crate::persistence::fingerprint::fingerprint_file_within;
use crate::persistence::workspace_files::WorkspaceBlobs;

use super::{SaveProjectRequest, SavedProject};

pub fn save_project_file(
    resolved: &Path,
    request: &SaveProjectRequest,
    commit: &CommitFn<'_>,
    blobs: &dyn WorkspaceBlobs,
    source: Option<&Path>,
) -> Result<SavedProject, DocumentStoreError> {
    // The request is untrusted: store the re-serialized validated model, never the caller's raw JSON.
    let mut manifest = parse_manifest_value(request.manifest.clone())?;
    let fallbacks: Vec<&Path> = source.into_iter().chain([resolved]).collect();
    let (files, missing_files) = embed_files(&fallbacks, request.files_index.as_deref(), blobs)?;

    manifest.format.version = lowest_format_version(files.index.is_some());

    let manifest_text = serde_json::to_string(&manifest).map_err(|error| {
        DocumentStoreError::schema_issue(
            "manifest",
            format!("project manifest is not serializable: {error}"),
        )
    })?;

    let mut frames: BTreeMap<String, (String, String)> = BTreeMap::new();
    let mut previews: BTreeMap<String, Vec<u8>> = BTreeMap::new();
    let mut references: BTreeMap<(String, String), Vec<u8>> = BTreeMap::new();
    for (id, frame) in &request.frames {
        let frame_manifest: Manifest =
            serde_json::from_value(frame.manifest.clone()).map_err(|error| {
                DocumentStoreError::schema_issue(
                    format!("frames/{id}/manifest.json"),
                    format!("frame manifest is not valid for the current schema: {error}"),
                )
            })?;
        let issues = frame_manifest.validate();
        if !issues.is_empty() {
            return Err(DocumentStoreError::SchemaError { issues });
        }
        let frame_manifest_text = serde_json::to_string(&frame_manifest).map_err(|error| {
            DocumentStoreError::schema_issue(
                format!("frames/{id}/manifest.json"),
                format!("frame manifest is not serializable: {error}"),
            )
        })?;
        parse_artwork(&frame.artwork).map_err(DocumentStoreError::from)?;
        frames.insert(id.clone(), (frame_manifest_text, frame.artwork.clone()));
        if let Some(preview) = &frame.preview {
            previews.insert(id.clone(), preview.clone());
        }
        for (asset, bytes) in &frame.references {
            references.insert((id.clone(), asset.clone()), bytes.clone());
        }
    }

    let bytes = write_project(
        &manifest_text,
        &frames,
        &previews,
        &references,
        request.instructions.as_deref(),
        request.skills_index.as_deref(),
        &request.skill_bodies,
        &request.skill_resources,
        request.mcp.as_deref(),
        request.agent_settings.as_deref(),
        &request.references,
        &files,
    )
    .map_err(|error| DocumentStoreError::SerializeFailed {
        message: format!("cannot serialize the project container: {error}"),
    })?;

    // Self-validate the generated container before it replaces anything.
    match open_project(&bytes) {
        Ok(_) => {}
        Err(error) => {
            return Err(DocumentStoreError::SelfValidation {
                message: format!("generated project container failed validation: {error}"),
            })
        }
    }

    // Refuse to destructively downgrade an existing newer project version.
    if existing_is_future_version(resolved) {
        return Err(DocumentStoreError::SelfValidation {
            message: "refusing to overwrite a newer project version with current-version content"
                .into(),
        });
    }

    if let Some(expected) = &request.expected_fingerprint {
        match fingerprint_file_within(resolved, MAX_PROJECT_ARCHIVE_BYTES) {
            Ok(current) if expected.matches(&current) => {}
            Ok(current) => {
                return Err(DocumentStoreError::ExternalConflict {
                    modified_at: current.modified_at,
                    size_bytes: current.size_bytes,
                    sha256: current.sha256,
                })
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                return Err(DocumentStoreError::TargetMissing {
                    message: "the project file was deleted or moved while it was open; \
                              save it to a new path with Save As"
                        .into(),
                })
            }
            Err(error) => return Err(DocumentStoreError::save_io(&error)),
        }
    }

    commit(resolved, &bytes).map_err(|error| DocumentStoreError::save_io(&error))?;

    let fingerprint = fingerprint_file_within(resolved, MAX_PROJECT_ARCHIVE_BYTES)
        .map_err(|error| DocumentStoreError::save_io(&error))?;

    Ok(SavedProject {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: bytes.len() as u64,
        revision: request.revision,
        fingerprint,
        missing_files,
    })
}

// A file found nowhere stays declared without bytes rather than failing the save and losing the user's other edits.
fn embed_files(
    fallbacks: &[&Path],
    index: Option<&str>,
    blobs: &dyn WorkspaceBlobs,
) -> Result<(ProjectFileEntries, Vec<String>), DocumentStoreError> {
    let Some(index) = index else {
        return Ok((ProjectFileEntries::default(), Vec::new()));
    };

    let records = parse_files_index(index)?;

    if records.is_empty() {
        return Ok((ProjectFileEntries::default(), Vec::new()));
    }

    let containers: Vec<OnceCell<Option<Vec<u8>>>> =
        fallbacks.iter().map(|_| OnceCell::new()).collect();
    let mut files = ProjectFileEntries {
        index: Some(index.to_string()),
        blobs: BTreeMap::new(),
    };
    let mut missing = Vec::new();

    for record in &records {
        let stored = blobs
            .read(&record.sha256)
            .ok()
            .filter(|bytes| blob_matches(record, bytes));

        let bytes = stored.or_else(|| {
            let found = fallbacks.iter().zip(&containers).find_map(|(path, cell)| {
                let container = cell.get_or_init(|| {
                    read_binary_file(path, Some(MAX_PROJECT_ARCHIVE_BYTES as u64))
                        .ok()
                        .map(|(bytes, _)| bytes)
                });

                read_container_blob(container.as_deref()?, record)
            })?;
            let _ = blobs.put(&record.sha256, &found);

            Some(found)
        });

        match bytes {
            Some(bytes) => {
                files.blobs.insert(record.entry_file(), bytes);
            }
            None => missing.push(record.id.clone()),
        }
    }

    Ok((files, missing))
}

fn existing_is_future_version(resolved: &Path) -> bool {
    let Ok((bytes, _)) = read_binary_file(resolved, Some(MAX_PROJECT_ARCHIVE_BYTES as u64)) else {
        return false;
    };
    peek_format_version(&bytes).is_some_and(|version| version > PROJECT_FORMAT_VERSION)
}
