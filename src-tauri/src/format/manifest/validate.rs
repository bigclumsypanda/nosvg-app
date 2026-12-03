use crate::format::error::SchemaIssue;
use crate::format::{is_reference_name, CURRENT_FORMAT_VERSION, FORMAT_ID};

use super::predicates::{
    is_capability_id, is_feature_flag_name, is_hex_color, is_identifier, is_lowercase_hex_sha256,
    is_lowercase_uuid, is_media_type, is_preserve_aspect_ratio, validate_length,
    validate_timestamp,
};
use super::validate_layers::validate_layers;
use super::{
    AiNotes, CanvasPrefs, DocumentInfo, ExportPrefs, Features, FormatInfo, Manifest, ReferenceMeta,
};

impl Manifest {
    pub fn validate(&self) -> Vec<SchemaIssue> {
        let mut issues = Vec::new();

        validate_format(&self.format, &mut issues);
        validate_document(&self.document, &mut issues);
        validate_canvas(&self.canvas, &mut issues);
        validate_layers(&self.layers, &mut issues);
        validate_references(self.references.as_deref(), &mut issues);
        validate_ai_notes(self.ai_notes.as_ref(), &mut issues);
        validate_features(self.features.as_ref(), &mut issues);
        validate_export(self.export.as_ref(), &mut issues);

        issues
    }
}

fn validate_format(format: &FormatInfo, issues: &mut Vec<SchemaIssue>) {
    if format.id != FORMAT_ID {
        issues.push(SchemaIssue {
            location: "format.id".into(),
            message: format!("must be '{FORMAT_ID}', got '{}'", format.id),
        });
    }
    if format.version != CURRENT_FORMAT_VERSION {
        issues.push(SchemaIssue {
            location: "format.version".into(),
            message: format!("must be {}, got {}", CURRENT_FORMAT_VERSION, format.version),
        });
    }
}

fn validate_document(document: &DocumentInfo, issues: &mut Vec<SchemaIssue>) {
    if !is_identifier(&document.uuid) || !is_lowercase_uuid(&document.uuid) {
        issues.push(SchemaIssue {
            location: "document.uuid".into(),
            message: "must be a lowercase RFC 4122 UUID".into(),
        });
    }
    validate_length(issues, "document.name", &document.name, 1, 256);
    validate_timestamp(issues, "document.createdAt", &document.created_at);
    validate_timestamp(issues, "document.updatedAt", &document.updated_at);
}

fn validate_canvas(canvas: &CanvasPrefs, issues: &mut Vec<SchemaIssue>) {
    let view_box = &canvas.view_box;
    if !view_box.width.is_finite()
        || !view_box.height.is_finite()
        || !view_box.min_x.is_finite()
        || !view_box.min_y.is_finite()
    {
        issues.push(SchemaIssue {
            location: "canvas.viewBox".into(),
            message: "viewBox values must be finite numbers".into(),
        });
    } else {
        if view_box.width <= 0.0 {
            issues.push(SchemaIssue {
                location: "canvas.viewBox.width".into(),
                message: "must be positive".into(),
            });
        }
        if view_box.height <= 0.0 {
            issues.push(SchemaIssue {
                location: "canvas.viewBox.height".into(),
                message: "must be positive".into(),
            });
        }
    }
    if canvas.width == 0 {
        issues.push(SchemaIssue {
            location: "canvas.width".into(),
            message: "must be positive".into(),
        });
    }
    if canvas.height == 0 {
        issues.push(SchemaIssue {
            location: "canvas.height".into(),
            message: "must be positive".into(),
        });
    }
    if !is_preserve_aspect_ratio(&canvas.preserve_aspect_ratio) {
        issues.push(SchemaIssue {
            location: "canvas.preserveAspectRatio".into(),
            message: "invalid SVG preserveAspectRatio value".into(),
        });
    }
    if !matches!(
        canvas.units.as_str(),
        "px" | "mm" | "cm" | "in" | "pt" | "pc" | "%"
    ) {
        issues.push(SchemaIssue {
            location: "canvas.units".into(),
            message: "must be one of px, mm, cm, in, pt, pc, %".into(),
        });
    }
}

fn validate_references(references: Option<&[ReferenceMeta]>, issues: &mut Vec<SchemaIssue>) {
    let Some(references) = references else {
        return;
    };
    let mut reference_names = std::collections::BTreeSet::new();
    for (index, reference) in references.iter().enumerate() {
        let location = format!("references[{index}]");
        if !is_reference_name(&reference.name) {
            issues.push(SchemaIssue {
                location: format!("{location}.name"),
                message: "must match lowercase [a-z0-9][a-z0-9._-]{0,63}".into(),
            });
        }
        if !reference_names.insert(reference.name.clone()) {
            issues.push(SchemaIssue {
                location: format!("{location}.name"),
                message: format!("duplicate reference name '{}'", reference.name),
            });
        }
        validate_length(
            issues,
            &format!("{location}.mediaType"),
            &reference.media_type,
            1,
            128,
        );
        if !is_media_type(&reference.media_type) {
            issues.push(SchemaIssue {
                location: format!("{location}.mediaType"),
                message: "must be a MIME type like 'image/png' (type/subtype)".into(),
            });
        }
        if !is_lowercase_hex_sha256(&reference.sha256) {
            issues.push(SchemaIssue {
                location: format!("{location}.sha256"),
                message: "must be 64 lowercase hex characters".into(),
            });
        }
        if let Some(role) = &reference.role {
            validate_length(issues, &format!("{location}.role"), role, 0, 64);
        }
        if let Some(description) = &reference.description {
            validate_length(
                issues,
                &format!("{location}.description"),
                description,
                0,
                512,
            );
        }
    }
}

fn validate_ai_notes(ai_notes: Option<&AiNotes>, issues: &mut Vec<SchemaIssue>) {
    let Some(ai_notes) = ai_notes else {
        return;
    };
    if let Some(summary) = &ai_notes.summary {
        validate_length(issues, "aiNotes.summary", summary, 0, 4000);
    }
    if let Some(updated_at) = &ai_notes.updated_at {
        validate_timestamp(issues, "aiNotes.updatedAt", updated_at);
    }
}

fn validate_features(features: Option<&Features>, issues: &mut Vec<SchemaIssue>) {
    let Some(features) = features else {
        return;
    };
    for flag in features.flags.keys() {
        if !is_feature_flag_name(flag) {
            issues.push(SchemaIssue {
                location: format!("features.flags['{flag}']"),
                message: "flag name must match [a-z][a-z0-9._-]{0,63}".into(),
            });
        }
    }
    let mut seen_capabilities = std::collections::BTreeSet::new();
    for capability in &features.capabilities {
        if !is_capability_id(capability) {
            issues.push(SchemaIssue {
                location: format!("features.capabilities[{capability}]"),
                message: "capability id must match [a-z][a-z0-9]*(.[a-z0-9]+)*".into(),
            });
        }
        if !seen_capabilities.insert(capability.clone()) {
            issues.push(SchemaIssue {
                location: format!("features.capabilities[{capability}]"),
                message: format!("duplicate capability id '{capability}'"),
            });
        }
    }
}

fn validate_export(export: Option<&ExportPrefs>, issues: &mut Vec<SchemaIssue>) {
    let Some(export) = export else {
        return;
    };
    if !export.scale.is_finite() || export.scale <= 0.0 {
        issues.push(SchemaIssue {
            location: "export.scale".into(),
            message: "must be a positive finite number".into(),
        });
    }
    if !export.background.transparent {
        match &export.background.color {
            Some(color) if is_hex_color(color) => {}
            _ => issues.push(SchemaIssue {
                location: "export.background.color".into(),
                message: "required #RRGGBB or #RRGGBBAA when background is opaque".into(),
            }),
        }
    }
}
