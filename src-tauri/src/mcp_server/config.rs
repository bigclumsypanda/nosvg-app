use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::security::error::CommandError;

use super::instructions::validate_instructions;

pub const MCP_ENDPOINT_PATH: &str = "/mcp";

const MIN_PORT: u16 = 1024;

pub const LIST_TOOLS_TIMEOUT: Duration = Duration::from_secs(15);

pub const READ_RESOURCE_TIMEOUT: Duration = Duration::from_secs(60);

pub const MAX_REQUEST_BODY_BYTES: usize = 24 * 1024 * 1024;

pub const CALL_TOOL_TIMEOUT: Duration = Duration::from_secs(330);

// There is no authentication: `Loopback` is the safe default, `Network` an explicit user opt-in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum McpServerExposure {
    Loopback,
    Network,
}

impl McpServerExposure {
    pub fn bind_address(self, port: u16) -> SocketAddr {
        let host = match self {
            McpServerExposure::Loopback => IpAddr::V4(Ipv4Addr::LOCALHOST),
            McpServerExposure::Network => IpAddr::V4(Ipv4Addr::UNSPECIFIED),
        };

        SocketAddr::new(host, port)
    }

    pub fn advertised_host(self) -> IpAddr {
        match self {
            McpServerExposure::Loopback => IpAddr::V4(Ipv4Addr::LOCALHOST),
            McpServerExposure::Network => {
                local_ip_address::local_ip().unwrap_or(IpAddr::V4(Ipv4Addr::LOCALHOST))
            }
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpServerStartRequest {
    pub exposure: McpServerExposure,
    pub port: u16,
    pub instructions: String,
}

impl McpServerStartRequest {
    pub fn validate(&self) -> Result<(), CommandError> {
        if self.port < MIN_PORT {
            return Err(CommandError::service(format!(
                "MCP server port must be between {MIN_PORT} and 65535"
            )));
        }

        validate_instructions(&self.instructions)
    }
}

pub fn endpoint_url(host: IpAddr, port: u16) -> String {
    let address = SocketAddr::new(host, port);

    format!("http://{address}{MCP_ENDPOINT_PATH}")
}
