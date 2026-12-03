use std::fmt;

use crate::security::error::CommandError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum VectorizeError {
    Cancelled,
    Input(String),
    UnknownHandle,
    Failed(String),
}

impl fmt::Display for VectorizeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            VectorizeError::Cancelled => write!(f, "the vectorization was cancelled"),
            VectorizeError::Input(message) | VectorizeError::Failed(message) => {
                write!(f, "{message}")
            }
            VectorizeError::UnknownHandle => write!(
                f,
                "this trace is no longer held by NoSVG; trace the picture again"
            ),
        }
    }
}

impl From<vtracer::Error> for VectorizeError {
    fn from(error: vtracer::Error) -> Self {
        match error {
            vtracer::Error::Cancelled => VectorizeError::Cancelled,
            other => VectorizeError::Failed(format!("tracing failed: {other}")),
        }
    }
}

impl From<VectorizeError> for CommandError {
    fn from(error: VectorizeError) -> Self {
        CommandError::service(error.to_string())
    }
}
