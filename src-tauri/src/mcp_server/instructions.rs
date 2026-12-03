use std::sync::{Arc, RwLock};

use crate::security::error::CommandError;

const MAX_INSTRUCTIONS_BYTES: usize = 64 * 1024;

#[derive(Clone, Default)]
pub struct ServerInstructions(Arc<RwLock<Arc<str>>>);

impl ServerInstructions {
    #[cfg(test)]
    pub fn new(text: &str) -> Self {
        Self(Arc::new(RwLock::new(Arc::from(text))))
    }

    pub fn current(&self) -> Arc<str> {
        self.0
            .read()
            .map(|text| Arc::clone(&text))
            .unwrap_or_else(|poisoned| Arc::clone(&poisoned.into_inner()))
    }

    pub fn replace(&self, text: &str) -> Result<(), CommandError> {
        validate_instructions(text)?;

        let mut current = self
            .0
            .write()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *current = Arc::from(text);

        Ok(())
    }
}

pub fn validate_instructions(text: &str) -> Result<(), CommandError> {
    if text.len() > MAX_INSTRUCTIONS_BYTES {
        return Err(CommandError::service(
            "MCP server instructions are too large",
        ));
    }

    Ok(())
}
