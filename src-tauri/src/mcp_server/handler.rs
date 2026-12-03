use std::sync::Arc;

use rmcp::model::{
    CacheScope, CallToolRequestParams, CallToolResponse, CallToolResult, Implementation,
    ListResourceTemplatesResult, ListResourcesResult, ListToolsResult, PaginatedRequestParams,
    ReadResourceRequestParams, ReadResourceResponse, ReadResourceResult, Resource,
    ResourceContents, ResourceTemplate, ResultType, ServerCapabilities, ServerConfig, Tool,
};
use rmcp::service::RequestContext;
use rmcp::{ErrorData as McpError, RoleServer, ServerHandler};
use serde::Deserialize;
use serde_json::Value;

use super::bridge::{ToolCall, WebviewToolBridge};

const SERVER_NAME: &str = "nosvg";

const SERVER_TITLE: &str = "NoSVG";

#[derive(Clone)]
pub struct NoSvgMcpServer {
    bridge: Arc<WebviewToolBridge>,
    instructions: Arc<str>,
}

impl NoSvgMcpServer {
    pub fn new(bridge: Arc<WebviewToolBridge>, instructions: Arc<str>) -> Self {
        Self {
            bridge,
            instructions,
        }
    }
}

impl ServerHandler for NoSvgMcpServer {
    fn get_info(&self) -> ServerConfig {
        let mut server_info = Implementation::new(SERVER_NAME, env!("CARGO_PKG_VERSION"));
        server_info.title = Some(SERVER_TITLE.into());

        ServerConfig::new(
            ServerCapabilities::builder()
                .enable_tools()
                .enable_resources()
                .build(),
        )
        .with_server_info(server_info)
        .with_instructions(self.instructions.to_string())
    }

    async fn list_tools(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListToolsResult, McpError> {
        let value = self.bridge.list_tools().await.map_err(internal_error)?;
        let tools: Vec<Tool> = serde_json::from_value(value)
            .map_err(|error| internal_error(format!("invalid tool list from NoSVG: {error}")))?;

        Ok(ListToolsResult::with_all_items(tools)
            .with_ttl_ms(0)
            .with_cache_scope(CacheScope::Private))
    }

    async fn list_resources(
        &self,
        request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListResourcesResult, McpError> {
        let cursor = request.and_then(|params| params.cursor);
        let value = self
            .bridge
            .list_resources(cursor)
            .await
            .map_err(internal_error)?;
        let page: ResourcePage = serde_json::from_value(value).map_err(|error| {
            internal_error(format!("invalid resource list from NoSVG: {error}"))
        })?;
        let mut result = ListResourcesResult::with_all_items(page.resources)
            .with_ttl_ms(0)
            .with_cache_scope(CacheScope::Private);
        result.next_cursor = page.next_cursor;

        Ok(result)
    }

    async fn list_resource_templates(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListResourceTemplatesResult, McpError> {
        let value = self
            .bridge
            .list_resource_templates()
            .await
            .map_err(internal_error)?;
        let templates: Vec<ResourceTemplate> = serde_json::from_value(value).map_err(|error| {
            internal_error(format!("invalid resource templates from NoSVG: {error}"))
        })?;

        Ok(ListResourceTemplatesResult::with_all_items(templates)
            .with_ttl_ms(0)
            .with_cache_scope(CacheScope::Private))
    }

    async fn read_resource(
        &self,
        request: ReadResourceRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<ReadResourceResponse, McpError> {
        let value = self
            .bridge
            .read_resource(request.uri)
            .await
            .map_err(internal_error)?;
        let read: ResourceRead = serde_json::from_value(value)
            .map_err(|error| internal_error(format!("invalid resource from NoSVG: {error}")))?;

        match read {
            ResourceRead::Found { contents } => Ok(ReadResourceResult::new(contents)
                .with_ttl_ms(0)
                .with_cache_scope(CacheScope::Private)
                .into()),
            ResourceRead::NotFound { not_found } => {
                Err(McpError::resource_not_found(not_found, None))
            }
        }
    }

    async fn call_tool(
        &self,
        request: CallToolRequestParams,
        context: RequestContext<RoleServer>,
    ) -> Result<CallToolResponse, McpError> {
        let call = ToolCall {
            name: request.name.to_string(),
            arguments: request
                .arguments
                .map(Value::Object)
                .unwrap_or(Value::Object(Default::default())),
            client_name: context.meta.client_info().map(|client| client.name),
        };
        let value = tokio::select! {
            value = self.bridge.call_tool(call) => value.map_err(internal_error)?,
            () = context.ct.cancelled() => return Err(internal_error("the client cancelled the call")),
        };
        let mut result: CallToolResult = serde_json::from_value(value)
            .map_err(|error| internal_error(format!("invalid tool result from NoSVG: {error}")))?;
        result.result_type = Some(ResultType::COMPLETE);

        Ok(result.into())
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ResourcePage {
    resources: Vec<Resource>,
    next_cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum ResourceRead {
    Found {
        contents: Vec<ResourceContents>,
    },
    NotFound {
        #[serde(rename = "notFound")]
        not_found: String,
    },
}

fn internal_error(message: impl Into<String>) -> McpError {
    McpError::internal_error(message.into(), None)
}
