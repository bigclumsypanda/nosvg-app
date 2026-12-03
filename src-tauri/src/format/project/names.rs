use crate::format::error::OpenError;
use crate::format::is_reference_name;

use super::files::{is_file_blob_name, FILES_INDEX_ENTRY, FILES_PREFIX};
use super::ids::is_entry_id;
use super::references::{is_reference_image_name, REFERENCES_IMAGE_PREFIX, REFERENCES_INDEX_ENTRY};
use super::settings::AGENT_SETTINGS_ENTRY;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ProjectEntryKind {
    Manifest,
    FrameManifest(String),
    FrameArtwork(String),
    FramePreview(String),
    FrameReference(String, String),
    AgentInstructions,
    AgentSkillsIndex,
    AgentSkillBody(String),
    AgentSkillResource(String, String),
    AgentMcp,
    AgentSettings,
    AgentReferencesIndex,
    AgentReferenceImage(String),
    FilesIndex,
    FileBlob(String),
}

pub fn validate_project_entry_name(name: &str) -> Result<ProjectEntryKind, OpenError> {
    if name.is_empty() {
        return Err(OpenError::invalid_archive("entry name is empty"));
    }
    if name.ends_with('/') {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is a directory entry outside the canonical layout"
        )));
    }
    if name.as_bytes()[0] == b'/' {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is an absolute path"
        )));
    }
    if name.contains('\\') {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' contains a backslash"
        )));
    }
    if name.contains('\0') {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' contains a NUL byte"
        )));
    }

    let components: Vec<&str> = name.split('/').collect();
    if components.len() > 5 {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is deeper than 5 components"
        )));
    }
    for component in &components {
        if component.is_empty() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' contains an empty path segment"
            )));
        }
        if *component == "." || *component == ".." {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' contains a '{component}' path segment"
            )));
        }
        if component.len() > 255 {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' has an overlong path component"
            )));
        }
    }

    if name == "manifest.json" {
        return Ok(ProjectEntryKind::Manifest);
    }
    if name == "agent/instructions.md" {
        return Ok(ProjectEntryKind::AgentInstructions);
    }
    if name == "agent/skills/index.json" {
        return Ok(ProjectEntryKind::AgentSkillsIndex);
    }
    if name == "agent/mcp.json" {
        return Ok(ProjectEntryKind::AgentMcp);
    }
    if name == AGENT_SETTINGS_ENTRY {
        return Ok(ProjectEntryKind::AgentSettings);
    }
    if name == REFERENCES_INDEX_ENTRY {
        return Ok(ProjectEntryKind::AgentReferencesIndex);
    }
    if let Some(file) = name.strip_prefix(REFERENCES_IMAGE_PREFIX) {
        if is_reference_image_name(file) {
            return Ok(ProjectEntryKind::AgentReferenceImage(file.to_string()));
        }
    }

    if name == FILES_INDEX_ENTRY {
        return Ok(ProjectEntryKind::FilesIndex);
    }
    if let Some(file) = name.strip_prefix(FILES_PREFIX) {
        if is_file_blob_name(file) {
            return Ok(ProjectEntryKind::FileBlob(file.to_string()));
        }
    }

    if let Some(rest) = name.strip_prefix("frames/") {
        let parts: Vec<&str> = rest.split('/').collect();
        match parts.as_slice() {
            [frame_id, "manifest.json"] if is_entry_id(frame_id) => {
                return Ok(ProjectEntryKind::FrameManifest((*frame_id).to_string()));
            }
            [frame_id, "artwork.svg"] if is_entry_id(frame_id) => {
                return Ok(ProjectEntryKind::FrameArtwork((*frame_id).to_string()));
            }
            [frame_id, "preview.png"] if is_entry_id(frame_id) => {
                return Ok(ProjectEntryKind::FramePreview((*frame_id).to_string()));
            }
            [frame_id, "references", asset]
                if is_entry_id(frame_id) && is_reference_name(asset) =>
            {
                return Ok(ProjectEntryKind::FrameReference(
                    (*frame_id).to_string(),
                    (*asset).to_string(),
                ));
            }
            _ => {}
        }
    }

    if let Some(rest) = name.strip_prefix("agent/skills/") {
        let parts: Vec<&str> = rest.split('/').collect();
        match parts.as_slice() {
            [skill_id, "SKILL.md"] if is_entry_id(skill_id) => {
                return Ok(ProjectEntryKind::AgentSkillBody((*skill_id).to_string()));
            }
            [skill_id, "resources", resource]
                if is_entry_id(skill_id) && is_reference_name(resource) =>
            {
                return Ok(ProjectEntryKind::AgentSkillResource(
                    (*skill_id).to_string(),
                    (*resource).to_string(),
                ));
            }
            _ => {}
        }
    }

    Err(OpenError::invalid_archive(format!(
        "entry '{name}' is outside the canonical project layout"
    )))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_canonical_project_entries() {
        let id = "550e8400-e29b-41d4-a716-446655440000";
        assert!(matches!(
            validate_project_entry_name("manifest.json"),
            Ok(ProjectEntryKind::Manifest)
        ));
        assert!(matches!(
            validate_project_entry_name(&format!("frames/{id}/artwork.svg")),
            Ok(ProjectEntryKind::FrameArtwork(_))
        ));
        assert!(matches!(
            validate_project_entry_name("agent/mcp.json"),
            Ok(ProjectEntryKind::AgentMcp)
        ));
        assert!(matches!(
            validate_project_entry_name("agent/references/index.json"),
            Ok(ProjectEntryKind::AgentReferencesIndex)
        ));
        assert!(matches!(
            validate_project_entry_name(&format!("agent/references/{id}.png")),
            Ok(ProjectEntryKind::AgentReferenceImage(_))
        ));
    }

    #[test]
    fn rejects_traversal_and_unknown_entries() {
        assert!(validate_project_entry_name("frames/../escape").is_err());
        assert!(validate_project_entry_name("chat/transcript.json").is_err());
        assert!(validate_project_entry_name("frames/ABC/artwork.svg").is_err());
        assert!(validate_project_entry_name("agent/references/image.gif").is_err());
        assert!(validate_project_entry_name("agent/references/nested/a.png").is_err());
    }
}
