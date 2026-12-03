use std::sync::Arc;

use rmcp::transport::streamable_http_server::session::never::NeverSessionManager;
use rmcp::transport::streamable_http_server::{StreamableHttpServerConfig, StreamableHttpService};
use serde::Serialize;
use tokio::sync::Mutex;
use tokio_util::sync::CancellationToken;

use crate::security::error::CommandError;

use super::bridge::WebviewToolBridge;
use super::config::{
    endpoint_url, McpServerExposure, McpServerStartRequest, MAX_REQUEST_BODY_BYTES,
    MCP_ENDPOINT_PATH,
};
use super::handler::NoSvgMcpServer;
use super::instructions::ServerInstructions;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(
    tag = "state",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum McpServerStatus {
    Stopped,
    Running {
        url: String,
        exposure: McpServerExposure,
        port: u16,
    },
}

struct RunningServer {
    token: CancellationToken,
    task: tauri::async_runtime::JoinHandle<()>,
    status: McpServerStatus,
}

pub struct McpServerRuntime {
    bridge: Arc<WebviewToolBridge>,
    running: Mutex<Option<RunningServer>>,
    instructions: ServerInstructions,
}

impl McpServerRuntime {
    pub fn new(bridge: Arc<WebviewToolBridge>) -> Self {
        Self {
            bridge,
            running: Mutex::new(None),
            instructions: ServerInstructions::default(),
        }
    }

    pub fn bridge(&self) -> &WebviewToolBridge {
        &self.bridge
    }

    pub async fn start(
        &self,
        request: McpServerStartRequest,
    ) -> Result<McpServerStatus, CommandError> {
        request.validate()?;

        let mut running = self.running.lock().await;
        Self::shutdown(running.take()).await;
        self.instructions.replace(&request.instructions)?;

        let listener = tokio::net::TcpListener::bind(request.exposure.bind_address(request.port))
            .await
            .map_err(|error| {
                CommandError::service(format!("cannot listen on port {}: {error}", request.port))
            })?;
        let port = listener.local_addr()?.port();
        let token = CancellationToken::new();
        let router = router(
            Arc::clone(&self.bridge),
            self.instructions.clone(),
            &request,
            token.child_token(),
        );
        let shutdown = token.clone();
        let task = tauri::async_runtime::spawn(async move {
            let served = axum::serve(listener, router)
                .with_graceful_shutdown(async move { shutdown.cancelled_owned().await })
                .await;

            if let Err(error) = served {
                log::warn!("[nosvg] MCP server stopped: {error}");
            }
        });
        let status = McpServerStatus::Running {
            url: endpoint_url(request.exposure.advertised_host(), port),
            exposure: request.exposure,
            port,
        };
        *running = Some(RunningServer {
            token,
            task,
            status: status.clone(),
        });

        Ok(status)
    }

    pub fn set_instructions(&self, instructions: &str) -> Result<(), CommandError> {
        self.instructions.replace(instructions)
    }

    pub async fn stop(&self) -> McpServerStatus {
        let mut running = self.running.lock().await;
        Self::shutdown(running.take()).await;

        McpServerStatus::Stopped
    }

    pub async fn status(&self) -> McpServerStatus {
        let running = self.running.lock().await;

        match running.as_ref() {
            Some(server) if !server.task.inner().is_finished() => server.status.clone(),
            _ => McpServerStatus::Stopped,
        }
    }

    async fn shutdown(server: Option<RunningServer>) {
        let Some(server) = server else {
            return;
        };

        server.token.cancel();
        let _ = server.task.await;
    }
}

// Refuse requests carrying `Origin` (DNS rebinding); loopback keeps rmcp's loopback-only `Host` allowlist.
pub fn router(
    bridge: Arc<WebviewToolBridge>,
    instructions: ServerInstructions,
    request: &McpServerStartRequest,
    token: CancellationToken,
) -> axum::Router {
    let mut config = StreamableHttpServerConfig::default()
        .with_legacy_session_mode(false)
        .with_json_response(true)
        .with_sse_keep_alive(None)
        .with_cancellation_token(token)
        .with_max_request_body_bytes(MAX_REQUEST_BODY_BYTES)
        .enforce_origin_validation();

    if request.exposure == McpServerExposure::Network {
        config = config.disable_allowed_hosts();
    }

    let service: StreamableHttpService<NoSvgMcpServer, NeverSessionManager> =
        StreamableHttpService::new(
            move || {
                Ok(NoSvgMcpServer::new(
                    Arc::clone(&bridge),
                    instructions.current(),
                ))
            },
            Default::default(),
            config,
        );

    axum::Router::new().nest_service(MCP_ENDPOINT_PATH, service)
}
