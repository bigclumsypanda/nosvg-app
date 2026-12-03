use crate::format::error::OpenError;

pub const AGENT_SETTINGS_ENTRY: &str = "agent/settings.json";

const BOOLEAN_SWITCHES: [&str; 2] = ["instructionsEnabled", "skillsEnabled"];

// Ignore unknown keys so files from newer builds still open.
pub fn validate_agent_settings(text: Option<&str>) -> Result<(), OpenError> {
    let Some(text) = text else {
        return Ok(());
    };
    let value: serde_json::Value = serde_json::from_str(text).map_err(|error| {
        OpenError::schema_issue(
            AGENT_SETTINGS_ENTRY,
            format!("{AGENT_SETTINGS_ENTRY} is not valid JSON: {error}"),
        )
    })?;
    let object = value.as_object().ok_or_else(|| {
        OpenError::schema_issue(
            AGENT_SETTINGS_ENTRY,
            format!("{AGENT_SETTINGS_ENTRY} must be an object"),
        )
    })?;

    for key in BOOLEAN_SWITCHES {
        let invalid = object.get(key).is_some_and(|flag| !flag.is_boolean());

        if invalid {
            return Err(OpenError::schema_issue(
                AGENT_SETTINGS_ENTRY,
                format!("'{key}' must be a boolean"),
            ));
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_missing_and_valid_settings() {
        assert!(validate_agent_settings(None).is_ok());
        assert!(validate_agent_settings(Some(r#"{"instructionsEnabled":false}"#)).is_ok());
        assert!(validate_agent_settings(Some(r#"{"skillsEnabled":false}"#)).is_ok());
        assert!(validate_agent_settings(Some(r#"{"future":1}"#)).is_ok());
    }

    #[test]
    fn rejects_malformed_settings() {
        assert!(validate_agent_settings(Some("[]")).is_err());
        assert!(validate_agent_settings(Some("{")).is_err());
        assert!(validate_agent_settings(Some(r#"{"instructionsEnabled":"no"}"#)).is_err());
        assert!(validate_agent_settings(Some(r#"{"skillsEnabled":0}"#)).is_err());
    }
}
