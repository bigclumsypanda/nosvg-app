use serde::Deserialize;
use tauri::State;

use crate::mcp_server::bridge::BridgeReply;
use crate::mcp_server::config::McpServerStartRequest;
use crate::mcp_server::runtime::{McpServerRuntime, McpServerStatus};
use crate::security::error::CommandError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpServerRespondRequest {
    pub request_id: String,
    pub reply: BridgeReply,
}

#[tauri::command(rename = "mcp_server.start")]
pub async fn mcp_server_start(
    state: State<'_, McpServerRuntime>,
    request: McpServerStartRequest,
) -> Result<McpServerStatus, CommandError> {
    state.start(request).await
}

#[tauri::command(rename = "mcp_server.stop")]
pub async fn mcp_server_stop(
    state: State<'_, McpServerRuntime>,
) -> Result<McpServerStatus, CommandError> {
    Ok(state.stop().await)
}

#[tauri::command(rename = "mcp_server.status")]
pub async fn mcp_server_status(
    state: State<'_, McpServerRuntime>,
) -> Result<McpServerStatus, CommandError> {
    Ok(state.status().await)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpServerInstructionsRequest {
    pub instructions: String,
}

#[tauri::command(rename = "mcp_server.set_instructions")]
pub fn mcp_server_set_instructions(
    state: State<'_, McpServerRuntime>,
    request: McpServerInstructionsRequest,
) -> Result<(), CommandError> {
    state.set_instructions(&request.instructions)
}

#[tauri::command(rename = "mcp_server.respond")]
pub fn mcp_server_respond(
    state: State<'_, McpServerRuntime>,
    request: McpServerRespondRequest,
) -> Result<(), CommandError> {
    state.bridge().resolve(&request.request_id, request.reply);

    Ok(())
}
