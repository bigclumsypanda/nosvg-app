// Save writes the lowest version that holds the content, so projects without files still open in version-2 builds.

use serde_json::Value;

use crate::format::error::OpenError;

use super::manifest::{MIN_PROJECT_FORMAT_VERSION, PROJECT_FORMAT_VERSION};

struct ProjectMigration {
    from: u32,
    apply: fn(&mut Value),
}

const MIGRATIONS: &[ProjectMigration] = &[ProjectMigration {
    from: 2,
    apply: |_| {},
}];

pub fn declared_version(value: &Value) -> Option<u32> {
    let version = value.get("format")?.get("version")?.as_u64()?;

    u32::try_from(version).ok()
}

pub fn migrate_project_manifest(mut value: Value) -> Result<Value, OpenError> {
    let Some(mut version) = declared_version(&value) else {
        return Ok(value);
    };

    if version > PROJECT_FORMAT_VERSION {
        return Err(OpenError::invalid_archive(format!(
            "format version {version} is newer than this build supports ({PROJECT_FORMAT_VERSION})"
        )));
    }
    if version < MIN_PROJECT_FORMAT_VERSION {
        return Ok(value);
    }

    while version < PROJECT_FORMAT_VERSION {
        let Some(step) = MIGRATIONS.iter().find(|step| step.from == version) else {
            return Err(OpenError::invalid_archive(format!(
                "no migration from project format version {version}"
            )));
        };

        (step.apply)(&mut value);
        version += 1;
        value["format"]["version"] = Value::from(version);
    }

    Ok(value)
}

pub fn lowest_format_version(has_files: bool) -> u32 {
    if has_files {
        3
    } else {
        MIN_PROJECT_FORMAT_VERSION
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lifts_version_two_and_refuses_newer_versions() {
        let v2 = serde_json::json!({ "format": { "id": "nosvg/project", "version": 2 } });
        let v9 = serde_json::json!({ "format": { "id": "nosvg/project", "version": 9 } });

        assert_eq!(
            declared_version(&migrate_project_manifest(v2).expect("v2")),
            Some(PROJECT_FORMAT_VERSION)
        );
        assert!(migrate_project_manifest(v9).is_err());
    }

    #[test]
    fn writes_the_lowest_version_that_holds_the_content() {
        assert_eq!(lowest_format_version(false), 2);
        assert_eq!(lowest_format_version(true), 3);
    }
}
