use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OpenMode {
    ReadWrite,
    ReadOnly,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchemaIssue {
    pub location: String,
    pub message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum WarningCode {
    #[serde(rename = "format.migrated")]
    FormatMigrated,
    #[serde(rename = "managed.extra_id")]
    ExtraManagedId,
    #[serde(rename = "canvas.viewbox_mismatch")]
    ViewBoxMismatch,
    #[serde(rename = "preview.ignored")]
    PreviewIgnored,
    #[serde(rename = "reference.unlisted")]
    ReferenceUnlisted,
    #[serde(rename = "format.future_read_only")]
    FutureVersionReadOnly,
}

impl std::fmt::Display for WarningCode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            WarningCode::FormatMigrated => "format.migrated",
            WarningCode::ExtraManagedId => "managed.extra_id",
            WarningCode::ViewBoxMismatch => "canvas.viewbox_mismatch",
            WarningCode::PreviewIgnored => "preview.ignored",
            WarningCode::ReferenceUnlisted => "reference.unlisted",
            WarningCode::FutureVersionReadOnly => "format.future_read_only",
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompatibilityWarning {
    pub code: WarningCode,
    pub message: String,
}

impl CompatibilityWarning {
    pub fn new(code: WarningCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum OpenError {
    InvalidArchive { message: String },
    SchemaError { issues: Vec<SchemaIssue> },
    SvgError { message: String },
    MissingResource { name: String },
}

impl OpenError {
    pub fn invalid_archive(message: impl Into<String>) -> Self {
        OpenError::InvalidArchive {
            message: message.into(),
        }
    }

    pub fn schema_issue(location: impl Into<String>, message: impl Into<String>) -> Self {
        OpenError::SchemaError {
            issues: vec![SchemaIssue {
                location: location.into(),
                message: message.into(),
            }],
        }
    }

    pub fn svg_error(message: impl Into<String>) -> Self {
        OpenError::SvgError {
            message: message.into(),
        }
    }

    pub fn missing_resource(name: impl Into<String>) -> Self {
        OpenError::MissingResource { name: name.into() }
    }
}

impl std::fmt::Display for OpenError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            OpenError::InvalidArchive { message } => write!(f, "invalid archive: {message}"),
            OpenError::SchemaError { issues } => {
                write!(f, "schema error ({} issue(s)):", issues.len())?;
                for issue in issues {
                    write!(f, "\n  {}: {}", issue.location, issue.message)?;
                }
                Ok(())
            }
            OpenError::SvgError { message } => write!(f, "svg error: {message}"),
            OpenError::MissingResource { name } => write!(f, "missing resource: {name}"),
        }
    }
}

impl std::error::Error for OpenError {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schema_error_lists_all_issues_deterministically() {
        let error = OpenError::SchemaError {
            issues: vec![
                SchemaIssue {
                    location: "document.uuid".into(),
                    message: "not a UUID".into(),
                },
                SchemaIssue {
                    location: "canvas.height".into(),
                    message: "must be positive".into(),
                },
            ],
        };
        let rendered = error.to_string();
        assert!(rendered.contains("schema error (2 issue(s))"));
        assert!(rendered.contains("document.uuid: not a UUID"));
        assert!(rendered.contains("canvas.height: must be positive"));
    }

    #[test]
    fn warning_codes_serialize_with_dotted_forms() {
        let code = CompatibilityWarning::new(WarningCode::ExtraManagedId, "extra id");
        let value = serde_json::to_value(&code).unwrap();
        assert_eq!(value["code"], "managed.extra_id");
        assert_eq!(value["message"], "extra id");
    }

    #[test]
    fn open_error_serializes_with_kind_tag() {
        let value = serde_json::to_value(OpenError::invalid_archive("boom")).unwrap();
        assert_eq!(value["kind"], "invalid_archive");
        assert_eq!(value["message"], "boom");
    }
}
