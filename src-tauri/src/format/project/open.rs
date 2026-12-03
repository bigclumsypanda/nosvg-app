use std::collections::{BTreeMap, HashSet};
use std::io::{Cursor, Read};

use zip::read::ZipArchive;

use crate::format::document::reconcile_manifest_with_artwork;
use crate::format::error::{OpenError, SchemaIssue};
use crate::format::{
    MAX_INDIVIDUAL_UNCOMPRESSED, MAX_PROJECT_ARCHIVE_BYTES, MAX_PROJECT_ENTRY_COUNT,
    MAX_PROJECT_TOTAL_UNCOMPRESSED,
};

use super::files::{validate_file_entries, ProjectFileEntries};
use super::manifest::{parse_manifest, ProjectManifest};
use super::names::{validate_project_entry_name, ProjectEntryKind};
use super::references::{validate_reference_entries, ProjectReferenceEntries};
use super::settings::validate_agent_settings;

#[derive(Debug, Clone, PartialEq)]
pub struct ProjectFrame {
    pub id: String,
    pub manifest: String,
    pub artwork: String,
    pub preview: Option<Vec<u8>>,
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ProjectDocument {
    pub manifest: ProjectManifest,
    pub frames: BTreeMap<String, ProjectFrame>,
    pub instructions: Option<String>,
    pub skills_index: Option<String>,
    pub skill_bodies: BTreeMap<String, String>,
    pub skill_resources: BTreeMap<String, BTreeMap<String, String>>,
    pub mcp: Option<String>,
    pub agent_settings: Option<String>,
    pub references: ProjectReferenceEntries,
    pub files: ProjectFileEntries,
}

pub(crate) fn peek_format_version(bytes: &[u8]) -> Option<u32> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).ok()?;
    let mut file = archive.by_name("manifest.json").ok()?;
    let mut text = String::new();
    file.read_to_string(&mut text).ok()?;
    let value: serde_json::Value = serde_json::from_str(&text).ok()?;
    let version = value.get("format")?.get("version")?.as_u64()?;
    u32::try_from(version).ok()
}

pub fn open_project(bytes: &[u8]) -> Result<ProjectDocument, OpenError> {
    if bytes.len() > MAX_PROJECT_ARCHIVE_BYTES {
        return Err(OpenError::invalid_archive(
            "container exceeds the archive size limit",
        ));
    }

    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|error| {
        OpenError::invalid_archive(format!("cannot read ZIP container: {error}"))
    })?;
    if archive.len() > MAX_PROJECT_ENTRY_COUNT {
        return Err(OpenError::invalid_archive(
            "container exceeds the entry limit",
        ));
    }

    let mut manifest_text: Option<String> = None;
    let mut frame_manifests: BTreeMap<String, String> = BTreeMap::new();
    let mut frame_artworks: BTreeMap<String, String> = BTreeMap::new();
    let mut frame_previews: BTreeMap<String, Vec<u8>> = BTreeMap::new();
    let mut frame_references: BTreeMap<(String, String), Vec<u8>> = BTreeMap::new();
    let mut instructions: Option<String> = None;
    let mut skills_index: Option<String> = None;
    let mut skill_bodies: BTreeMap<String, String> = BTreeMap::new();
    let mut skill_resources: BTreeMap<(String, String), String> = BTreeMap::new();
    let mut mcp: Option<String> = None;
    let mut references = ProjectReferenceEntries::default();
    let mut agent_settings: Option<String> = None;
    let mut files = ProjectFileEntries::default();
    let mut seen: HashSet<String> = HashSet::new();
    let mut total_uncompressed: usize = 0;

    for index in 0..archive.len() {
        let mut file = archive.by_index(index).map_err(|error| {
            OpenError::invalid_archive(format!("cannot read entry {index}: {error}"))
        })?;
        let name = file
            .name()
            .map_err(|error| {
                OpenError::invalid_archive(format!("cannot read entry {index} name: {error}"))
            })?
            .into_owned();
        let kind = validate_project_entry_name(&name)?;

        if file.is_symlink() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is a symlink"
            )));
        }
        if file.encrypted() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is encrypted"
            )));
        }
        if file.is_dir() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is an unexpected directory"
            )));
        }
        if !seen.insert(name.clone()) {
            return Err(OpenError::invalid_archive(format!(
                "duplicate entry name '{name}'"
            )));
        }

        let mut bytes = Vec::new();
        file.by_ref()
            .take(MAX_INDIVIDUAL_UNCOMPRESSED as u64 + 1)
            .read_to_end(&mut bytes)
            .map_err(|error| {
                OpenError::invalid_archive(format!("cannot read entry '{name}': {error}"))
            })?;
        if bytes.len() > MAX_INDIVIDUAL_UNCOMPRESSED {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' exceeds the entry size limit"
            )));
        }
        total_uncompressed = total_uncompressed
            .checked_add(bytes.len())
            .ok_or_else(|| OpenError::invalid_archive("total uncompressed size overflows"))?;
        if total_uncompressed > MAX_PROJECT_TOTAL_UNCOMPRESSED {
            return Err(OpenError::invalid_archive(
                "container exceeds the total size limit",
            ));
        }

        match kind {
            ProjectEntryKind::Manifest => {
                manifest_text = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::FrameManifest(id) => {
                frame_manifests.insert(id, utf8(bytes, &name)?);
            }
            ProjectEntryKind::FrameArtwork(id) => {
                frame_artworks.insert(id, utf8(bytes, &name)?);
            }
            ProjectEntryKind::FramePreview(id) => {
                frame_previews.insert(id, bytes);
            }
            ProjectEntryKind::FrameReference(frame, asset) => {
                frame_references.insert((frame, asset), bytes);
            }
            ProjectEntryKind::AgentInstructions => {
                instructions = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentSkillsIndex => {
                skills_index = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentSkillBody(id) => {
                skill_bodies.insert(id, utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentSkillResource(skill, path) => {
                skill_resources.insert((skill, path), utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentMcp => {
                mcp = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentSettings => {
                agent_settings = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentReferencesIndex => {
                references.index = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::AgentReferenceImage(file) => {
                references.images.insert(file, bytes);
            }
            ProjectEntryKind::FilesIndex => {
                files.index = Some(utf8(bytes, &name)?);
            }
            ProjectEntryKind::FileBlob(file) => {
                files.blobs.insert(file, bytes);
            }
        }
    }

    let manifest_text =
        manifest_text.ok_or_else(|| OpenError::missing_resource("manifest.json"))?;
    let manifest = parse_manifest(&manifest_text)?;
    let manifest_frame_ids: HashSet<&str> = manifest
        .frames
        .iter()
        .map(|frame| frame.id.as_str())
        .collect();

    for frame_id in frame_manifests
        .keys()
        .chain(frame_artworks.keys())
        .chain(frame_previews.keys())
        .chain(frame_references.keys().map(|(owner, _)| owner))
    {
        if !manifest_frame_ids.contains(frame_id.as_str()) {
            return Err(OpenError::invalid_archive(format!(
                "orphan frame entry '{frame_id}' is not referenced by the project manifest"
            )));
        }
    }
    for frame in &manifest.frames {
        if !frame_manifests.contains_key(frame.id.as_str()) {
            return Err(OpenError::missing_resource(format!(
                "frames/{}/manifest.json",
                frame.id
            )));
        }
        if !frame_artworks.contains_key(frame.id.as_str()) {
            return Err(OpenError::missing_resource(format!(
                "frames/{}/artwork.svg",
                frame.id
            )));
        }
    }

    reject_literal_secrets(mcp.as_deref())?;
    validate_reference_entries(&references)?;
    validate_agent_settings(agent_settings.as_deref())?;
    validate_file_entries(&files)?;

    let mut frames: BTreeMap<String, ProjectFrame> = BTreeMap::new();
    for frame in &manifest.frames {
        let frame_manifest = frame_manifests
            .get(frame.id.as_str())
            .expect("checked above");
        let artwork = frame_artworks
            .get(frame.id.as_str())
            .expect("checked above");
        let mut references: BTreeMap<String, Vec<u8>> = BTreeMap::new();
        for ((owner, asset), bytes) in &frame_references {
            if owner == &frame.id {
                references.insert(asset.clone(), bytes.clone());
            }
        }
        validate_frame_manifest(frame_manifest, artwork, &references, &frame.id)?;
        frames.insert(
            frame.id.clone(),
            ProjectFrame {
                id: frame.id.clone(),
                manifest: frame_manifest.clone(),
                artwork: artwork.clone(),
                preview: frame_previews.get(frame.id.as_str()).cloned(),
                references,
            },
        );
    }

    let declared_skill_ids = declared_skill_ids(skills_index.as_deref())?;
    if declared_skill_ids.is_none() && (!skill_bodies.is_empty() || !skill_resources.is_empty()) {
        return Err(OpenError::invalid_archive(
            "orphan skill entries without agent/skills/index.json",
        ));
    }
    if let Some(declared_skill_ids) = &declared_skill_ids {
        for skill_id in skill_bodies
            .keys()
            .chain(skill_resources.keys().map(|(skill, _)| skill))
        {
            if !declared_skill_ids.contains(skill_id.as_str()) {
                return Err(OpenError::invalid_archive(format!(
                    "orphan skill entry for skill '{skill_id}' is not declared in agent/skills/index.json"
                )));
            }
        }
    }

    let mut grouped_resources: BTreeMap<String, BTreeMap<String, String>> = BTreeMap::new();
    for ((skill, path), content) in skill_resources {
        grouped_resources
            .entry(skill)
            .or_default()
            .insert(path, content);
    }

    Ok(ProjectDocument {
        manifest,
        frames,
        instructions,
        skills_index,
        skill_bodies,
        skill_resources: grouped_resources,
        mcp,
        agent_settings,
        references,
        files,
    })
}

fn utf8(bytes: Vec<u8>, name: &str) -> Result<String, OpenError> {
    String::from_utf8(bytes).map_err(|error| {
        OpenError::invalid_archive(format!("entry '{name}' is not valid UTF-8: {error}"))
    })
}

fn validate_frame_manifest(
    manifest_json: &str,
    artwork: &str,
    references: &BTreeMap<String, Vec<u8>>,
    frame_id: &str,
) -> Result<(), OpenError> {
    let mut manifest: crate::format::manifest::Manifest = serde_json::from_str(manifest_json)
        .map_err(|error| {
            OpenError::schema_issue(
                format!("frames/{frame_id}/manifest.json"),
                format!("frame manifest violates the schema: {error}"),
            )
        })?;
    let parsed_artwork = crate::format::svg::parse_artwork(artwork)
        .map_err(|error| OpenError::svg_error(format!("frames/{frame_id}/artwork.svg: {error}")))?;
    reconcile_manifest_with_artwork(&mut manifest, &parsed_artwork, references).map_err(
        |error| match error {
            OpenError::SchemaError { issues } => OpenError::SchemaError {
                issues: issues
                    .into_iter()
                    .map(|issue| SchemaIssue {
                        location: format!("frames/{frame_id}/{}", issue.location),
                        message: issue.message,
                    })
                    .collect(),
            },
            OpenError::MissingResource { name } => {
                OpenError::missing_resource(format!("frames/{frame_id}/{name}"))
            }
            other => other,
        },
    )?;
    Ok(())
}

fn declared_skill_ids(skills_index: Option<&str>) -> Result<Option<HashSet<String>>, OpenError> {
    let Some(text) = skills_index else {
        return Ok(None);
    };
    let value: serde_json::Value = serde_json::from_str(text).map_err(|error| {
        OpenError::schema_issue(
            "agent/skills/index.json",
            format!("agent/skills/index.json is not valid JSON: {error}"),
        )
    })?;
    let entries = value.as_array().ok_or_else(|| {
        OpenError::schema_issue(
            "agent/skills/index.json",
            "agent/skills/index.json must be an array",
        )
    })?;
    let mut ids = HashSet::new();
    for entry in entries {
        let id = entry
            .as_object()
            .and_then(|object| object.get("id"))
            .and_then(serde_json::Value::as_str)
            .ok_or_else(|| {
                OpenError::schema_issue(
                    "agent/skills/index.json",
                    "each skill entry must be an object with a string 'id'",
                )
            })?;
        ids.insert(id.to_string());
    }
    Ok(Some(ids))
}

// The archive holds only public config plus `secretRef`; reject literal secret fields before trusting any data.
fn reject_literal_secrets(mcp_json: Option<&str>) -> Result<(), OpenError> {
    let Some(text) = mcp_json else {
        return Ok(());
    };
    let value: serde_json::Value = serde_json::from_str(text).map_err(|error| {
        OpenError::schema_issue(
            "agent/mcp.json",
            format!("agent/mcp.json is not valid JSON: {error}"),
        )
    })?;
    let servers = value.as_array().ok_or_else(|| {
        OpenError::schema_issue("agent/mcp.json", "agent/mcp.json must be an array")
    })?;
    let allowed = [
        "id",
        "stableKey",
        "displayName",
        "url",
        "enabled",
        "transportPolicy",
        "authMode",
        "secretRef",
        "timeoutMs",
        "allowedTools",
        "deniedTools",
        "createdAt",
        "updatedAt",
    ];
    for server in servers {
        let object = server.as_object().ok_or_else(|| {
            OpenError::schema_issue("agent/mcp.json", "each MCP server must be an object")
        })?;
        for key in object.keys() {
            if !allowed.contains(&key.as_str()) {
                return Err(OpenError::schema_issue(
                    "agent/mcp.json",
                    format!("unsupported MCP field '{key}' (secrets never enter the archive)"),
                ));
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use super::super::write::write_project;
    use super::*;

    fn frame_manifest() -> String {
        r#"{"format":{"id":"nosvg/document","version":1},"document":{"uuid":"550e8400-e29b-41d4-a716-446655440002","name":"Hero","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"canvas":{"viewBox":{"minX":0,"minY":0,"width":800,"height":600},"width":800,"height":600,"preserveAspectRatio":"xMidYMid meet","units":"px"},"layers":{"base":{"name":"Hero"}}}"#.to_string()
    }

    fn manifest_text() -> String {
        r#"{"format":{"id":"nosvg/project","version":2},"project":{"id":"550e8400-e29b-41d4-a716-446655440000","name":"Site","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"packs":[{"id":"550e8400-e29b-41d4-a716-446655440001","name":"Main","frameOrder":["550e8400-e29b-41d4-a716-446655440002"],"settings":{}}],"frames":[{"id":"550e8400-e29b-41d4-a716-446655440002","packId":"550e8400-e29b-41d4-a716-446655440001","name":"Hero","rect":{"x":0,"y":0,"width":800,"height":600},"background":{"mode":"transparent"},"settings":{}}],"projectSettings":{}}"#.to_string()
    }

    fn manifest_text_no_frames() -> String {
        r#"{"format":{"id":"nosvg/project","version":2},"project":{"id":"550e8400-e29b-41d4-a716-446655440000","name":"Site","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"packs":[{"id":"550e8400-e29b-41d4-a716-446655440001","name":"Main","frameOrder":[],"settings":{}}],"frames":[],"projectSettings":{}}"#.to_string()
    }

    #[test]
    fn round_trips_minimal_project() {
        let mut frames = BTreeMap::new();
        frames.insert(
            "550e8400-e29b-41d4-a716-446655440002".to_string(),
            (
                frame_manifest(),
                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 600\">\
                 <g data-nosvg-id=\"base\"/></svg>"
                    .to_string(),
            ),
        );
        let bytes = write_project(
            &manifest_text(),
            &frames,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &ProjectReferenceEntries::default(),
            &ProjectFileEntries::default(),
        )
        .unwrap();
        let opened = open_project(&bytes).unwrap();
        assert_eq!(opened.frames.len(), 1);
        assert_eq!(opened.manifest.project.name, "Site");
    }

    #[test]
    fn round_trips_the_file_library_and_rejects_an_undeclared_file() {
        let svg = br#"<svg xmlns="http://www.w3.org/2000/svg"/>"#.to_vec();
        let sha256 = crate::format::project::file_types::sha256_hex(&svg);
        let index = format!(
            r#"[{{"id":"f{}","name":"Logo.svg","type":"image/svg+xml","size":{},"sha256":"{sha256}","addedAt":"2026-10-16T00:00:00Z"}}]"#,
            &sha256[..12],
            svg.len()
        );
        let files = ProjectFileEntries {
            index: Some(index),
            blobs: BTreeMap::from([(format!("{sha256}.svg"), svg.clone())]),
        };
        let write = |files: &ProjectFileEntries| {
            write_project(
                &manifest_text_no_frames(),
                &BTreeMap::new(),
                &BTreeMap::new(),
                &BTreeMap::new(),
                None,
                None,
                &BTreeMap::new(),
                &BTreeMap::new(),
                None,
                None,
                &ProjectReferenceEntries::default(),
                files,
            )
            .unwrap()
        };
        let undeclared = ProjectFileEntries {
            index: Some("[]".into()),
            blobs: files.blobs.clone(),
        };

        assert_eq!(open_project(&write(&files)).unwrap().files, files);
        assert!(open_project(&write(&undeclared)).is_err());
    }

    #[test]
    fn round_trips_a_reference_library_and_agent_settings() {
        let id = "550e8400-e29b-41d4-a716-446655440009";
        let mut png = vec![0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
        png.extend_from_slice(&[1, 2, 3]);
        let library = ProjectReferenceEntries {
            index: Some(format!(
                r#"{{"enabled":true,"items":[{{"id":"{id}","file":"{id}.png","name":"Cat"}}]}}"#
            )),
            images: BTreeMap::from([(format!("{id}.png"), png)]),
        };
        let bytes = write_project(
            &manifest_text_no_frames(),
            &BTreeMap::new(),
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            Some(r#"{"instructionsEnabled":false}"#),
            &library,
            &ProjectFileEntries::default(),
        )
        .unwrap();
        let opened = open_project(&bytes).unwrap();

        assert_eq!(opened.references, library);
        assert_eq!(
            opened.agent_settings.as_deref(),
            Some(r#"{"instructionsEnabled":false}"#)
        );
    }

    #[test]
    fn rejects_an_undeclared_reference_image() {
        let bytes = hand_crafted_archive((
            "agent/references/550e8400-e29b-41d4-a716-446655440009.png",
            &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A],
        ));

        assert!(open_project(&bytes).is_err());
    }

    #[test]
    fn rejects_frame_with_dangling_layer_id() {
        let mut frames = BTreeMap::new();
        frames.insert(
            "550e8400-e29b-41d4-a716-446655440002".to_string(),
            (
                frame_manifest(),
                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 600\"></svg>"
                    .to_string(),
            ),
        );
        let bytes = write_project(
            &manifest_text(),
            &frames,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &ProjectReferenceEntries::default(),
            &ProjectFileEntries::default(),
        )
        .unwrap();
        let error = open_project(&bytes).unwrap_err().to_string();
        assert!(error.contains("base"), "unexpected error: {error}");
    }

    #[test]
    fn rejects_frame_reference_with_mismatched_hash() {
        let mut manifest = serde_json::from_str::<serde_json::Value>(&frame_manifest()).unwrap();
        manifest["references"] = serde_json::json!([{
            "name": "logo.png",
            "mediaType": "image/png",
            "sha256": "0".repeat(64),
        }]);
        let mut frames = BTreeMap::new();
        frames.insert(
            "550e8400-e29b-41d4-a716-446655440002".to_string(),
            (
                serde_json::to_string(&manifest).unwrap(),
                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 600\">\
                 <g data-nosvg-id=\"base\"/></svg>"
                    .to_string(),
            ),
        );
        let mut references = BTreeMap::new();
        references.insert(
            (
                "550e8400-e29b-41d4-a716-446655440002".to_string(),
                "logo.png".to_string(),
            ),
            b"not the expected bytes".to_vec(),
        );
        let bytes = write_project(
            &manifest_text(),
            &frames,
            &BTreeMap::new(),
            &references,
            None,
            None,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &ProjectReferenceEntries::default(),
            &ProjectFileEntries::default(),
        )
        .unwrap();
        let error = open_project(&bytes).unwrap_err().to_string();
        assert!(
            error.contains("sha256") || error.contains("SHA-256"),
            "unexpected error: {error}"
        );
    }

    fn hand_crafted_archive(extra_entry: (&str, &[u8])) -> Vec<u8> {
        use zip::write::SimpleFileOptions;

        let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
        let options = SimpleFileOptions::default();
        writer.start_file("manifest.json", options).unwrap();
        writer.write_all(manifest_text().as_bytes()).unwrap();
        writer
            .start_file(
                "frames/550e8400-e29b-41d4-a716-446655440002/manifest.json",
                options,
            )
            .unwrap();
        writer.write_all(frame_manifest().as_bytes()).unwrap();
        writer
            .start_file(
                "frames/550e8400-e29b-41d4-a716-446655440002/artwork.svg",
                options,
            )
            .unwrap();
        writer
            .write_all(
                b"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 600\">\
                  <g data-nosvg-id=\"base\"/></svg>",
            )
            .unwrap();
        writer.start_file(extra_entry.0, options).unwrap();
        writer.write_all(extra_entry.1).unwrap();
        writer.finish().unwrap().into_inner()
    }

    #[test]
    fn rejects_orphan_frame_reference_for_an_unlisted_frame() {
        let bytes = hand_crafted_archive((
            "frames/orphan0000-0000-0000-0000-000000000000/references/logo.png",
            b"bytes",
        ));
        let error = open_project(&bytes).unwrap_err().to_string();
        assert!(error.contains("orphan"), "unexpected error: {error}");
    }

    #[test]
    fn rejects_orphan_frame_preview_for_an_unlisted_frame() {
        let bytes = hand_crafted_archive((
            "frames/orphan0000-0000-0000-0000-000000000000/preview.png",
            b"not a real png",
        ));
        let error = open_project(&bytes).unwrap_err().to_string();
        assert!(error.contains("orphan"), "unexpected error: {error}");
    }

    #[test]
    fn rejects_skill_entry_not_declared_in_the_index() {
        let mut skill_bodies = BTreeMap::new();
        skill_bodies.insert(
            "skill0000-0000-0000-0000-000000000000".to_string(),
            "# Skill".to_string(),
        );
        let bytes = write_project(
            &manifest_text_no_frames(),
            &BTreeMap::new(),
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            Some("[]"),
            &skill_bodies,
            &BTreeMap::new(),
            None,
            None,
            &ProjectReferenceEntries::default(),
            &ProjectFileEntries::default(),
        )
        .unwrap();
        let error = open_project(&bytes).unwrap_err().to_string();
        assert!(error.contains("orphan"), "unexpected error: {error}");
    }

    #[test]
    fn rejects_orphan_frame_entries() {
        let mut frames = BTreeMap::new();
        frames.insert(
            "orphan0000-0000-0000-0000-000000000000".to_string(),
            (frame_manifest(), "<svg></svg>".to_string()),
        );
        let bytes = write_project(
            &manifest_text(),
            &frames,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &BTreeMap::new(),
            &BTreeMap::new(),
            None,
            None,
            &ProjectReferenceEntries::default(),
            &ProjectFileEntries::default(),
        )
        .unwrap();
        assert!(open_project(&bytes)
            .unwrap_err()
            .to_string()
            .contains("orphan"));
    }
}
