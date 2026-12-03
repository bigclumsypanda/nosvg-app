use serde_json::Value;

use crate::format::error::{CompatibilityWarning, WarningCode};
use crate::format::{CURRENT_FORMAT_VERSION, FORMAT_ID};

pub struct Migration {
    pub from_version: u32,
    pub name: &'static str,
    apply: fn(&mut Value) -> Result<(), MigrationError>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MigrationError {
    MissingMigration { from_version: u32 },
    NotAnObject,
    Message(String),
}

impl std::fmt::Display for MigrationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            MigrationError::MissingMigration { from_version } => {
                write!(
                    f,
                    "no migration is registered from format version {from_version}"
                )
            }
            MigrationError::NotAnObject => write!(f, "manifest root is not a JSON object"),
            MigrationError::Message(message) => f.write_str(message),
        }
    }
}

impl std::error::Error for MigrationError {}

pub fn migrations() -> &'static [Migration] {
    &[Migration {
        from_version: 0,
        name: "draft-to-v1",
        apply: migrate_draft_to_v1,
    }]
}

pub fn migrate_manifest(value: &mut Value, from_version: u32) -> Result<(), MigrationError> {
    apply_sequence(value, from_version, migrations())
}

pub fn apply_sequence(
    value: &mut Value,
    from_version: u32,
    sequence: &[Migration],
) -> Result<(), MigrationError> {
    let mut version = from_version;
    while version < CURRENT_FORMAT_VERSION {
        let step = sequence
            .iter()
            .find(|migration| migration.from_version == version)
            .ok_or(MigrationError::MissingMigration {
                from_version: version,
            })?;
        (step.apply)(value)?;
        version += 1;
        set_format_version(value, version)?;
    }
    Ok(())
}

pub fn migration_warning(from_version: u32) -> CompatibilityWarning {
    CompatibilityWarning::new(
        WarningCode::FormatMigrated,
        format!("format version {from_version} was migrated to {CURRENT_FORMAT_VERSION} in memory"),
    )
}

fn set_format_version(value: &mut Value, version: u32) -> Result<(), MigrationError> {
    let format = value
        .get_mut("format")
        .and_then(Value::as_object_mut)
        .ok_or(MigrationError::NotAnObject)?;
    format.insert("version".to_string(), Value::from(version));
    Ok(())
}

fn migrate_draft_to_v1(value: &mut Value) -> Result<(), MigrationError> {
    let object = value.as_object_mut().ok_or(MigrationError::NotAnObject)?;

    let format = object
        .entry("format")
        .or_insert_with(|| Value::Object(Default::default()))
        .as_object_mut()
        .ok_or(MigrationError::NotAnObject)?;
    if !format.contains_key("id") {
        format.insert("id".to_string(), Value::from(FORMAT_ID));
    }

    if let Some(document) = object.get_mut("document") {
        if let Some(document) = document.as_object_mut() {
            let has_usable_updated_at = matches!(
                document.get("updatedAt"),
                Some(Value::String(value)) if !value.is_empty()
            );
            if !has_usable_updated_at {
                if let Some(created_at) = document.get("createdAt").cloned() {
                    document.insert("updatedAt".to_string(), created_at);
                }
            }
        }
    }

    object.entry("export").or_insert_with(
        || serde_json::json!({ "scale": 1.0, "background": { "transparent": true } }),
    );
    object
        .entry("features")
        .or_insert_with(|| serde_json::json!({ "flags": {}, "capabilities": [] }));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sequential_migrations_apply_in_order() {
        let steps = [
            Migration {
                from_version: 1,
                name: "v1-to-v2",
                apply: |value: &mut Value| {
                    value
                        .as_object_mut()
                        .unwrap()
                        .insert("step1".into(), Value::from(true));
                    Ok(())
                },
            },
            Migration {
                from_version: 2,
                name: "v2-to-v3",
                apply: |value: &mut Value| {
                    let object = value.as_object_mut().unwrap();
                    let step1 = object.get("step1").and_then(Value::as_bool);
                    if step1 != Some(true) {
                        return Err(MigrationError::Message("step 2 ran before step 1".into()));
                    }
                    object.insert("step2".into(), Value::from(true));
                    Ok(())
                },
            },
        ];

        let mut value = serde_json::json!({ "format": { "id": FORMAT_ID, "version": 1 } });
        let mut version = 1;
        while version < 3 {
            let step = steps
                .iter()
                .find(|m| m.from_version == version)
                .expect("test step registered");
            (step.apply)(&mut value).expect("step applies");
            version += 1;
            set_format_version(&mut value, version).unwrap();
        }

        assert_eq!(value["step1"], true);
        assert_eq!(value["step2"], true);
        assert_eq!(value["format"]["version"], 3);
    }

    #[test]
    fn missing_migration_is_reported() {
        let mut value = serde_json::json!({});
        let sequence: Vec<Migration> = vec![];
        let error = apply_sequence(&mut value, 0, &sequence);
        assert_eq!(
            error,
            Err(MigrationError::MissingMigration { from_version: 0 })
        );
    }

    #[test]
    fn draft_to_v1_is_deterministic_and_complete() {
        let input = serde_json::json!({
            "format": {},
            "document": {
                "uuid": "123e4567-e89b-12d3-a456-426614174000",
                "name": "Draft",
                "createdAt": "2026-09-01T10:00:00Z"
            },
            "canvas": {
                "viewBox": { "minX": 0, "minY": 0, "width": 100, "height": 100 },
                "width": 100,
                "height": 100,
                "preserveAspectRatio": "xMidYMid meet",
                "units": "px"
            },
            "layers": {}
        });

        let mut first = input.clone();
        migrate_manifest(&mut first, 0).expect("draft migrates");
        let mut second = input;
        migrate_manifest(&mut second, 0).expect("draft migrates");

        assert_eq!(first, second, "migration must be deterministic");
        assert_eq!(first["format"]["id"], FORMAT_ID);
        assert_eq!(first["format"]["version"], CURRENT_FORMAT_VERSION);
        assert_eq!(
            first["document"]["updatedAt"], "2026-09-01T10:00:00Z",
            "updatedAt is synthesized from createdAt"
        );
        assert!(first["export"].is_object());
        assert!(first["features"].is_object());
    }
}
