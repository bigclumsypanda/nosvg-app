use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::format::error::{OpenError, SchemaIssue};
use crate::format::sorting::{validate_sorting_layers, SortingLayerRecord};

use super::migrate::migrate_project_manifest;

pub const PROJECT_FORMAT_ID: &str = "nosvg/project";
pub const PROJECT_FORMAT_VERSION: u32 = 3;
pub const MIN_PROJECT_FORMAT_VERSION: u32 = 2;

pub const MAX_PACKS_PER_PROJECT: usize = 64;
pub const MAX_FRAMES_PER_PACK: usize = 4096;
pub const MIN_FRAME_SIZE: f64 = 8.0;
pub const MAX_FRAME_SIZE: f64 = 16384.0;
pub const MAX_FRAME_COORD: f64 = 1_000_000.0;
pub const MAX_NAME_LENGTH: usize = 128;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectFormatInfo {
    pub id: String,
    pub version: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectIdentity {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FrameRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FrameBackground {
    pub mode: String,
    pub color: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PackRecord {
    pub id: String,
    pub name: String,
    pub frame_order: Vec<String>,
    pub settings: serde_json::Value,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FrameRecord {
    pub id: String,
    pub pack_id: String,
    pub name: String,
    pub rect: FrameRect,
    pub background: FrameBackground,
    pub settings: serde_json::Value,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectManifest {
    pub format: ProjectFormatInfo,
    pub project: ProjectIdentity,
    pub packs: Vec<PackRecord>,
    #[serde(default)]
    pub frames: Vec<FrameRecord>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub sorting_layers: Vec<SortingLayerRecord>,
    #[serde(default)]
    pub project_settings: serde_json::Value,
}

impl ProjectManifest {
    pub fn validate(&self) -> Vec<SchemaIssue> {
        let mut issues = Vec::new();

        if self.format.id != PROJECT_FORMAT_ID {
            issues.push(SchemaIssue {
                location: "format.id".into(),
                message: format!(
                    "unknown format id '{}' (expected '{PROJECT_FORMAT_ID}')",
                    self.format.id
                ),
            });
        }
        if self.format.version < PROJECT_FORMAT_VERSION {
            issues.push(SchemaIssue {
                location: "format.version".into(),
                message: format!("unsupported project version {}", self.format.version),
            });
        }
        if self.project.id.trim().is_empty() {
            issues.push(SchemaIssue {
                location: "project.id".into(),
                message: "project id must be non-empty".into(),
            });
        }
        if self.project.name.trim().is_empty() || self.project.name.len() > MAX_NAME_LENGTH {
            issues.push(SchemaIssue {
                location: "project.name".into(),
                message: "project name must be non-empty and within length limits".into(),
            });
        }
        if self.packs.is_empty() {
            issues.push(SchemaIssue {
                location: "packs".into(),
                message: "project must contain at least one pack".into(),
            });
        }
        if self.packs.len() > MAX_PACKS_PER_PROJECT {
            issues.push(SchemaIssue {
                location: "packs".into(),
                message: format!("project must contain at most {MAX_PACKS_PER_PROJECT} packs"),
            });
        }

        let mut pack_ids = HashSet::new();
        let mut frame_to_pack: HashMap<&str, &str> = HashMap::new();

        for pack in &self.packs {
            if !super::ids::is_entry_id(&pack.id) {
                issues.push(SchemaIssue {
                    location: format!("packs['{}'].id", pack.id),
                    message: "pack id is not entry-safe".into(),
                });
            }
            if !pack_ids.insert(pack.id.as_str()) {
                issues.push(SchemaIssue {
                    location: format!("packs['{}']", pack.id),
                    message: "duplicate pack id".into(),
                });
            }
            if pack.name.trim().is_empty() || pack.name.len() > MAX_NAME_LENGTH {
                issues.push(SchemaIssue {
                    location: format!("packs['{}'].name", pack.id),
                    message: "pack name must be non-empty and within length limits".into(),
                });
            }
            if pack.frame_order.len() > MAX_FRAMES_PER_PACK {
                issues.push(SchemaIssue {
                    location: format!("packs['{}'].frameOrder", pack.id),
                    message: "pack exceeds the frame limit".into(),
                });
            }
            let mut seen = HashSet::new();
            for frame_id in &pack.frame_order {
                if !seen.insert(frame_id.as_str()) {
                    issues.push(SchemaIssue {
                        location: format!("packs['{}'].frameOrder", pack.id),
                        message: format!("pack lists frame '{frame_id}' twice"),
                    });
                }
                if let Some(owner) = frame_to_pack.get(frame_id.as_str()) {
                    issues.push(SchemaIssue {
                        location: format!("packs['{}'].frameOrder", pack.id),
                        message: format!(
                            "frame '{frame_id}' is already assigned to pack '{owner}'"
                        ),
                    });
                } else {
                    frame_to_pack.insert(frame_id.as_str(), pack.id.as_str());
                }
            }
        }

        let mut frame_ids = HashSet::new();
        for frame in &self.frames {
            if !super::ids::is_entry_id(&frame.id) {
                issues.push(SchemaIssue {
                    location: format!("frames['{}'].id", frame.id),
                    message: "frame id is not entry-safe".into(),
                });
            }
            if !frame_ids.insert(frame.id.as_str()) {
                issues.push(SchemaIssue {
                    location: format!("frames['{}']", frame.id),
                    message: "duplicate frame id".into(),
                });
            }
            if !pack_ids.contains(frame.pack_id.as_str()) {
                issues.push(SchemaIssue {
                    location: format!("frames['{}'].packId", frame.id),
                    message: "frame references an unknown pack".into(),
                });
            }
            if frame.name.trim().is_empty() || frame.name.len() > MAX_NAME_LENGTH {
                issues.push(SchemaIssue {
                    location: format!("frames['{}'].name", frame.id),
                    message: "frame name must be non-empty and within length limits".into(),
                });
            }
            validate_rect(&frame.rect, &frame.id, &mut issues);
            validate_background(&frame.background, &frame.id, &mut issues);
        }

        for frame_id in frame_to_pack.keys() {
            if !frame_ids.contains(*frame_id) {
                issues.push(SchemaIssue {
                    location: "packs".into(),
                    message: format!("pack order references missing frame '{frame_id}'"),
                });
            }
        }
        for frame_id in &frame_ids {
            if !frame_to_pack.contains_key(*frame_id) {
                issues.push(SchemaIssue {
                    location: format!("frames['{frame_id}']"),
                    message: "frame is not assigned to any pack".into(),
                });
            }
        }
        validate_sorting_layers(&self.sorting_layers, &mut issues);

        issues
    }
}

fn validate_rect(rect: &FrameRect, frame_id: &str, issues: &mut Vec<SchemaIssue>) {
    if !rect.x.is_finite()
        || !rect.y.is_finite()
        || !rect.width.is_finite()
        || !rect.height.is_finite()
    {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].rect"),
            message: "rect fields must be finite numbers".into(),
        });
        return;
    }
    if rect.width < MIN_FRAME_SIZE || rect.height < MIN_FRAME_SIZE {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].rect"),
            message: format!("frame size must be at least {MIN_FRAME_SIZE}"),
        });
    }
    if rect.width > MAX_FRAME_SIZE || rect.height > MAX_FRAME_SIZE {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].rect"),
            message: format!("frame size must be at most {MAX_FRAME_SIZE}"),
        });
    }
    if rect.x.abs() > MAX_FRAME_COORD || rect.y.abs() > MAX_FRAME_COORD {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].rect"),
            message: "frame coordinates are out of range".into(),
        });
    }
}

fn validate_background(
    background: &FrameBackground,
    frame_id: &str,
    issues: &mut Vec<SchemaIssue>,
) {
    if background.mode == "transparent" {
        return;
    }
    if background.mode != "solid" {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].background"),
            message: "background mode must be 'solid' or 'transparent'".into(),
        });
        return;
    }
    let valid = background.color.as_deref().is_some_and(|color| {
        let hex = color.strip_prefix('#').unwrap_or("");
        matches!(hex.len(), 3 | 6 | 8) && hex.chars().all(|c| c.is_ascii_hexdigit())
    });
    if !valid {
        issues.push(SchemaIssue {
            location: format!("frames['{frame_id}'].background"),
            message: "solid background color must be a hex color".into(),
        });
    }
}

pub fn parse_manifest(text: &str) -> Result<ProjectManifest, OpenError> {
    let value: serde_json::Value = serde_json::from_str(text).map_err(|error| {
        OpenError::schema_issue(
            "manifest.json",
            format!("manifest.json is not valid JSON: {error}"),
        )
    })?;
    parse_manifest_value(value)
}

pub fn parse_manifest_value(value: serde_json::Value) -> Result<ProjectManifest, OpenError> {
    if value
        .get("format")
        .and_then(|format| format.get("id"))
        .and_then(serde_json::Value::as_str)
        == Some("nosvg/document")
    {
        return Err(OpenError::invalid_archive(
            "unsupported pre-project format: single-document .nosvg files are not project files",
        ));
    }
    let value = migrate_project_manifest(value)?;
    let manifest: ProjectManifest = serde_json::from_value(value).map_err(|error| {
        OpenError::schema_issue(
            "manifest.json",
            format!("manifest.json violates the project schema: {error}"),
        )
    })?;
    let issues = manifest.validate();
    if !issues.is_empty() {
        return Err(OpenError::SchemaError { issues });
    }
    Ok(manifest)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest_json() -> &'static str {
        r#"{"format":{"id":"nosvg/project","version":2},"project":{"id":"550e8400-e29b-41d4-a716-446655440000","name":"Site","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"packs":[{"id":"550e8400-e29b-41d4-a716-446655440001","name":"Main","frameOrder":["550e8400-e29b-41d4-a716-446655440002"],"settings":{}}],"frames":[{"id":"550e8400-e29b-41d4-a716-446655440002","packId":"550e8400-e29b-41d4-a716-446655440001","name":"Hero","rect":{"x":0,"y":0,"width":800,"height":600},"background":{"mode":"transparent"},"settings":{}}],"projectSettings":{}}"#
    }

    #[test]
    fn accepts_minimal_manifest() {
        assert!(parse_manifest(manifest_json()).is_ok());
    }

    #[test]
    fn opens_version_two_as_the_current_version_and_refuses_newer_ones() {
        let manifest = parse_manifest(manifest_json()).expect("v2");
        let newer = manifest_json().replace(r#""version":2"#, r#""version":4"#);

        assert_eq!(manifest.format.version, PROJECT_FORMAT_VERSION);
        assert!(parse_manifest(&newer)
            .unwrap_err()
            .to_string()
            .contains("newer"));
    }

    #[test]
    fn rejects_legacy_document_format_explicitly() {
        let error =
            parse_manifest(r#"{"format":{"id":"nosvg/document","version":1}}"#).unwrap_err();
        assert!(error.to_string().contains("pre-project"));
    }
}
