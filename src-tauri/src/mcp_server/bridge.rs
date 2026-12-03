use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::oneshot;

use super::config::{CALL_TOOL_TIMEOUT, LIST_TOOLS_TIMEOUT, READ_RESOURCE_TIMEOUT};

pub const MCP_SERVER_REQUEST_EVENT: &str = "nosvg://mcp-server/request";

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum BridgeRequest {
    ListTools {
        request_id: String,
    },
    CallTool {
        request_id: String,
        name: String,
        arguments: Value,
        #[serde(skip_serializing_if = "Option::is_none")]
        client_name: Option<String>,
    },
    ListResources {
        request_id: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        cursor: Option<String>,
    },
    ListResourceTemplates {
        request_id: String,
    },
    ReadResource {
        request_id: String,
        uri: String,
    },
    CancelCall {
        request_id: String,
    },
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum BridgeReply {
    Ok { value: Value },
    Failed { message: String },
}

pub struct ToolCall {
    pub name: String,
    pub arguments: Value,
    pub client_name: Option<String>,
}

type Emitter = dyn Fn(&BridgeRequest) -> Result<(), String> + Send + Sync;

type PendingTable = Mutex<HashMap<String, oneshot::Sender<BridgeReply>>>;

pub struct WebviewToolBridge {
    emit: Arc<Emitter>,
    pending: Arc<PendingTable>,
    next_id: AtomicU64,
}

impl WebviewToolBridge {
    pub fn new(
        emit: impl Fn(&BridgeRequest) -> Result<(), String> + Send + Sync + 'static,
    ) -> Self {
        Self {
            emit: Arc::new(emit),
            pending: Arc::new(Mutex::new(HashMap::new())),
            next_id: AtomicU64::new(1),
        }
    }

    pub async fn list_tools(&self) -> Result<Value, String> {
        let request_id = self.next_request_id();
        let request = BridgeRequest::ListTools {
            request_id: request_id.clone(),
        };

        self.exchange(request_id, request, LIST_TOOLS_TIMEOUT, false)
            .await
    }

    pub async fn list_resources(&self, cursor: Option<String>) -> Result<Value, String> {
        let request_id = self.next_request_id();
        let request = BridgeRequest::ListResources {
            request_id: request_id.clone(),
            cursor,
        };

        self.exchange(request_id, request, LIST_TOOLS_TIMEOUT, false)
            .await
    }

    pub async fn list_resource_templates(&self) -> Result<Value, String> {
        let request_id = self.next_request_id();
        let request = BridgeRequest::ListResourceTemplates {
            request_id: request_id.clone(),
        };

        self.exchange(request_id, request, LIST_TOOLS_TIMEOUT, false)
            .await
    }

    pub async fn read_resource(&self, uri: String) -> Result<Value, String> {
        let request_id = self.next_request_id();
        let request = BridgeRequest::ReadResource {
            request_id: request_id.clone(),
            uri,
        };

        self.exchange(request_id, request, READ_RESOURCE_TIMEOUT, false)
            .await
    }

    pub async fn call_tool(&self, call: ToolCall) -> Result<Value, String> {
        let request_id = self.next_request_id();
        let request = BridgeRequest::CallTool {
            request_id: request_id.clone(),
            name: call.name,
            arguments: call.arguments,
            client_name: call.client_name,
        };

        self.exchange(request_id, request, CALL_TOOL_TIMEOUT, true)
            .await
    }

    pub fn resolve(&self, request_id: &str, reply: BridgeReply) -> bool {
        let sender = self.lock_pending().remove(request_id);

        match sender {
            Some(sender) => sender.send(reply).is_ok(),
            None => false,
        }
    }

    #[cfg(test)]
    pub fn pending_count(&self) -> usize {
        self.lock_pending().len()
    }

    async fn exchange(
        &self,
        request_id: String,
        request: BridgeRequest,
        timeout: Duration,
        cancellable: bool,
    ) -> Result<Value, String> {
        let (sender, receiver) = oneshot::channel();
        self.lock_pending().insert(request_id.clone(), sender);

        let _guard = PendingGuard {
            pending: Arc::clone(&self.pending),
            request_id,
            cancel: cancellable.then(|| Arc::clone(&self.emit)),
        };

        (self.emit)(&request)?;

        match tokio::time::timeout(timeout, receiver).await {
            Ok(Ok(BridgeReply::Ok { value })) => Ok(value),
            Ok(Ok(BridgeReply::Failed { message })) => Err(message),
            Ok(Err(_)) => Err("NoSVG dropped the request".into()),
            Err(_) => Err("NoSVG did not answer in time; is a project open in the editor?".into()),
        }
    }

    fn next_request_id(&self) -> String {
        format!("mcp-{}", self.next_id.fetch_add(1, Ordering::Relaxed))
    }

    fn lock_pending(
        &self,
    ) -> std::sync::MutexGuard<'_, HashMap<String, oneshot::Sender<BridgeReply>>> {
        self.pending
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

struct PendingGuard {
    pending: Arc<PendingTable>,
    request_id: String,
    cancel: Option<Arc<Emitter>>,
}

impl Drop for PendingGuard {
    fn drop(&mut self) {
        let unanswered = self
            .pending
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .remove(&self.request_id)
            .is_some();

        if let (true, Some(emit)) = (unanswered, &self.cancel) {
            let request = BridgeRequest::CancelCall {
                request_id: self.request_id.clone(),
            };

            let _ = emit(&request);
        }
    }
}
