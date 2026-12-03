use std::collections::HashSet;
use std::sync::Mutex;

use super::MAX_CANCELLED_JOBS;

#[derive(Debug, Default)]
pub struct RenderCancellationState {
    pub(super) cancelled_jobs: Mutex<HashSet<String>>,
}

impl RenderCancellationState {
    pub fn cancel(&self, job_id: String) {
        let mut jobs = self
            .cancelled_jobs
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        if !jobs.contains(&job_id) && jobs.len() >= MAX_CANCELLED_JOBS {
            if let Some(victim) = jobs.iter().next().cloned() {
                jobs.remove(&victim);
            }
        }
        jobs.insert(job_id);
    }

    pub fn take_cancelled(&self, job_id: Option<&str>) -> bool {
        let Some(job_id) = job_id else {
            return false;
        };
        let mut jobs = self
            .cancelled_jobs
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        jobs.remove(job_id)
    }
}
