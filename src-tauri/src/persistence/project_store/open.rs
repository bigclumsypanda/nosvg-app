use std::path::Path;

use crate::filesystem::read_binary_file;
use crate::format::manifest::Manifest;
use crate::format::project::files::FILES_PREFIX;
use crate::format::project::open::open_project;
use crate::format::MAX_PROJECT_ARCHIVE_BYTES;
use crate::persistence::document_store::DocumentStoreError;
use crate::persistence::fingerprint::fingerprint_from_bytes;
use crate::persistence::workspace_files::WorkspaceBlobs;

use super::{OpenedProject, OpenedProjectFrame, OpenedProjectPayload};

pub fn open_project_file(
    resolved: &Path,
    blobs: &dyn WorkspaceBlobs,
) -> Result<OpenedProject, DocumentStoreError> {
    let (bytes, size) = read_binary_file(resolved, Some(MAX_PROJECT_ARCHIVE_BYTES as u64))
        .map_err(|error| DocumentStoreError::OpenIo {
            message: format!("cannot read the project file: {error}"),
        })?;
    let metadata =
        std::fs::symlink_metadata(resolved).map_err(|error| DocumentStoreError::OpenIo {
            message: format!("cannot inspect the project file: {error}"),
        })?;
    let fingerprint = fingerprint_from_bytes(
        resolved,
        &bytes,
        size,
        metadata.modified().unwrap_or(std::time::UNIX_EPOCH),
    );

    let document = open_project(&bytes)?;

    for (file, blob) in &document.files.blobs {
        let sha256 = file.split_once('.').map_or(file.as_str(), |(hash, _)| hash);

        if let Err(error) = blobs.put(sha256, blob) {
            eprintln!("[nosvg] cannot keep project file {FILES_PREFIX}{file}: {error}");
        }
    }

    let mut frames = std::collections::BTreeMap::new();
    for (id, frame) in document.frames {
        let manifest: Manifest = serde_json::from_str(&frame.manifest).map_err(|error| {
            DocumentStoreError::schema_issue(
                format!("frames/{id}/manifest.json"),
                format!("frame manifest is not valid for the current schema: {error}"),
            )
        })?;
        frames.insert(
            id,
            OpenedProjectFrame {
                manifest,
                artwork: frame.artwork,
                preview: frame.preview,
                references: frame.references,
            },
        );
    }

    Ok(OpenedProject {
        path: resolved.to_string_lossy().into_owned(),
        project: OpenedProjectPayload {
            manifest: document.manifest,
            frames,
            instructions: document.instructions,
            skills_index: document.skills_index,
            skill_bodies: document.skill_bodies,
            skill_resources: document.skill_resources,
            mcp: document.mcp,
            agent_settings: document.agent_settings,
            references: document.references,
            files_index: document.files.index,
        },
        fingerprint,
    })
}
