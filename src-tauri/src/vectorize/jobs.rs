use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard};

use vtracer::CancelToken;

use super::error::VectorizeError;

pub fn checkpoint(cancel: &CancelToken) -> Result<(), VectorizeError> {
    if cancel.is_cancelled() {
        return Err(VectorizeError::Cancelled);
    }

    Ok(())
}

#[derive(Default)]
pub struct VectorizeJobs {
    running: Mutex<HashMap<String, CancelToken>>,
}

impl VectorizeJobs {
    pub fn start(&self, request_id: Option<&str>) -> CancelToken {
        let token = CancelToken::new();

        if let Some(id) = request_id {
            self.lock().insert(id.to_string(), token.clone());
        }

        token
    }

    pub fn finish(&self, request_id: Option<&str>) {
        if let Some(id) = request_id {
            self.lock().remove(id);
        }
    }

    pub fn cancel(&self, request_id: &str) {
        if let Some(token) = self.lock().get(request_id) {
            token.cancel();
        }
    }

    fn lock(&self) -> MutexGuard<'_, HashMap<String, CancelToken>> {
        self.running
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}
