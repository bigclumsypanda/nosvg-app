use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tokio::sync::mpsc;
use tokio_util::sync::CancellationToken;
use tower::ServiceExt;

use super::bridge::{BridgeReply, BridgeRequest, ToolCall, WebviewToolBridge};
use super::config::{McpServerExposure, McpServerStartRequest};
use super::instructions::ServerInstructions;
use super::runtime::router;

fn answering_bridge(answer: fn(&BridgeRequest) -> BridgeReply) -> Arc<WebviewToolBridge> {
    let (sender, mut receiver) = mpsc::unbounded_channel::<BridgeRequest>();
    let bridge = Arc::new(WebviewToolBridge::new(move |request| {
        sender
            .send(request.clone())
            .map_err(|error| error.to_string())
    }));
    let responder = Arc::clone(&bridge);

    tokio::spawn(async move {
        while let Some(request) = receiver.recv().await {
            let request_id = match &request {
                BridgeRequest::ListTools { request_id } => request_id.clone(),
                BridgeRequest::CallTool { request_id, .. } => request_id.clone(),
                BridgeRequest::ListResources { request_id, .. }
                | BridgeRequest::ListResourceTemplates { request_id }
                | BridgeRequest::ReadResource { request_id, .. } => request_id.clone(),
                BridgeRequest::CancelCall { .. } => continue,
            };
            responder.resolve(&request_id, answer(&request));
        }
    });

    bridge
}

fn echo_webview(request: &BridgeRequest) -> BridgeReply {
    match request {
        BridgeRequest::ListTools { .. } => BridgeReply::Ok {
            value: json!([{
                "name": "get_project_context",
                "description": "Project context",
                "inputSchema": { "type": "object", "properties": {} }
            }]),
        },
        BridgeRequest::CallTool {
            name, arguments, ..
        } => BridgeReply::Ok {
            value: json!({
                "content": [{ "type": "text", "text": format!("{name} {arguments}") }],
                "isError": false
            }),
        },
        BridgeRequest::ListResources { .. } => BridgeReply::Ok {
            value: json!({
                "resources": [{ "uri": "nosvg://project/files/fa1b2c3d4e5f6", "name": "logo.svg", "mimeType": "image/svg+xml", "size": 42 }],
                "nextCursor": "page-2"
            }),
        },
        BridgeRequest::ListResourceTemplates { .. } => BridgeReply::Ok {
            value: json!([{ "uriTemplate": "nosvg://project/files/{id}", "name": "Project file" }]),
        },
        BridgeRequest::ReadResource { uri, .. } if uri.ends_with("fa1b2c3d4e5f6") => {
            BridgeReply::Ok {
                value: json!({ "contents": [{ "uri": uri, "mimeType": "image/png", "blob": "iVBORw0KGgo=" }] }),
            }
        }
        BridgeRequest::ReadResource { .. } => BridgeReply::Ok {
            value: json!({ "notFound": "No project file with this id." }),
        },
        BridgeRequest::CancelCall { .. } => BridgeReply::Ok { value: Value::Null },
    }
}

fn start_request(exposure: McpServerExposure) -> McpServerStartRequest {
    McpServerStartRequest {
        exposure,
        port: 7430,
        instructions: "Use NoSVG tools.".into(),
    }
}

fn legacy_post(body: Value) -> Request<Body> {
    Request::builder()
        .method("POST")
        .uri("/mcp")
        .header("host", "127.0.0.1:7430")
        .header("content-type", "application/json")
        .header("accept", "application/json, text/event-stream")
        .header("mcp-protocol-version", "2025-06-18")
        .body(Body::from(body.to_string()))
        .expect("request")
}

async fn json_body(response: axum::response::Response) -> Value {
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();

    serde_json::from_slice(&bytes).expect("json body")
}

#[tokio::test]
async fn bridge_round_trips_a_tool_call() {
    let bridge = answering_bridge(echo_webview);
    let value = bridge
        .call_tool(ToolCall {
            name: "get_layer".into(),
            arguments: json!({ "layerId": "door" }),
            client_name: None,
        })
        .await
        .expect("reply");

    assert_eq!(
        value["content"][0]["text"],
        json!("get_layer {\"layerId\":\"door\"}")
    );
    assert_eq!(bridge.pending_count(), 0);
}

#[tokio::test]
async fn bridge_reports_webview_failures() {
    let bridge = answering_bridge(|_| BridgeReply::Failed {
        message: "no project is open".into(),
    });

    assert_eq!(bridge.list_tools().await, Err("no project is open".into()));
    assert_eq!(bridge.pending_count(), 0);
}

#[tokio::test]
async fn bridge_cleans_up_when_the_webview_is_unreachable() {
    let bridge = WebviewToolBridge::new(|_| Err("window closed".into()));

    assert_eq!(bridge.list_tools().await, Err("window closed".into()));
    assert_eq!(bridge.pending_count(), 0);
    assert!(!bridge.resolve("mcp-1", BridgeReply::Ok { value: Value::Null }));
}

#[test]
fn start_request_rejects_privileged_ports() {
    let mut request = start_request(McpServerExposure::Loopback);
    request.port = 80;

    assert!(request.validate().is_err());
}

#[tokio::test]
async fn legacy_initialize_advertises_tools_and_instructions() {
    let app = router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let response = app
        .oneshot(legacy_post(json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": { "name": "test-client", "version": "1.0.0" }
            }
        })))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);

    let body = json_body(response).await;
    assert_eq!(body["result"]["serverInfo"]["name"], json!("nosvg"));
    assert_eq!(body["result"]["instructions"], json!("Use NoSVG tools."));
    assert!(body["result"]["capabilities"]["tools"].is_object());
}

#[tokio::test]
async fn replaced_instructions_reach_the_next_client_without_a_restart() {
    let instructions = ServerInstructions::new("Use NoSVG tools.");
    let app = router(
        answering_bridge(echo_webview),
        instructions.clone(),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let initialize = || {
        legacy_post(json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": { "name": "test-client", "version": "1.0.0" }
            }
        }))
    };

    instructions
        .replace("Use NoSVG tools.\n\n# Experiment guidance")
        .expect("replace");

    let switched_on = json_body(app.clone().oneshot(initialize()).await.expect("response")).await;

    instructions.replace("Use NoSVG tools.").expect("replace");

    let switched_off = json_body(app.oneshot(initialize()).await.expect("response")).await;

    assert_eq!(
        switched_on["result"]["instructions"],
        json!("Use NoSVG tools.\n\n# Experiment guidance")
    );
    assert_eq!(
        switched_off["result"]["instructions"],
        json!("Use NoSVG tools.")
    );
    assert!(instructions.replace(&"x".repeat(64 * 1024 + 1)).is_err());
}

#[tokio::test]
async fn legacy_tools_list_comes_from_the_webview() {
    let app = router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let response = app
        .oneshot(legacy_post(
            json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);

    let body = json_body(response).await;
    assert_eq!(
        body["result"]["tools"][0]["name"],
        json!("get_project_context")
    );
}

#[tokio::test]
async fn browser_origins_are_refused() {
    let app = router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let mut request = legacy_post(json!({ "jsonrpc": "2.0", "id": 3, "method": "tools/list" }));
    request
        .headers_mut()
        .insert("origin", "http://evil.example".parse().expect("header"));
    let response = app.oneshot(request).await.expect("response");

    assert_eq!(response.status(), StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn loopback_exposure_refuses_foreign_hosts() {
    let app = router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let mut request = legacy_post(json!({ "jsonrpc": "2.0", "id": 4, "method": "tools/list" }));
    request
        .headers_mut()
        .insert("host", "rebind.example:7430".parse().expect("header"));
    let response = app.oneshot(request).await.expect("response");

    assert_ne!(response.status(), StatusCode::OK);
}

#[tokio::test]
async fn modern_stateless_tool_call_reaches_the_webview() {
    let app = router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    );
    let body = json!({
        "jsonrpc": "2.0",
        "id": 5,
        "method": "tools/call",
        "params": {
            "name": "get_project_context",
            "arguments": {},
            "_meta": {
                "io.modelcontextprotocol/protocolVersion": "2026-07-28",
                "io.modelcontextprotocol/clientInfo": { "name": "modern-client", "version": "1.0.0" },
                "io.modelcontextprotocol/clientCapabilities": {}
            }
        }
    });
    let request = Request::builder()
        .method("POST")
        .uri("/mcp")
        .header("host", "127.0.0.1:7430")
        .header("content-type", "application/json")
        .header("accept", "application/json, text/event-stream")
        .header("mcp-protocol-version", "2026-07-28")
        .header("mcp-method", "tools/call")
        .header("mcp-name", "get_project_context")
        .body(Body::from(body.to_string()))
        .expect("request");
    let response = app.oneshot(request).await.expect("response");

    assert_eq!(response.status(), StatusCode::OK);

    let body = json_body(response).await;
    assert_eq!(body["result"]["resultType"], json!("complete"));
    assert_eq!(
        body["result"]["content"][0]["text"],
        json!("get_project_context {}")
    );
}

#[tokio::test]
async fn bridge_tells_the_webview_when_a_client_abandons_a_call() {
    let (sender, mut receiver) = mpsc::unbounded_channel::<BridgeRequest>();
    let bridge = Arc::new(WebviewToolBridge::new(move |request| {
        sender
            .send(request.clone())
            .map_err(|error| error.to_string())
    }));
    let calling = Arc::clone(&bridge);
    let call = tokio::spawn(async move {
        calling
            .call_tool(ToolCall {
                name: "mcp_docs_search".into(),
                arguments: json!({}),
                client_name: None,
            })
            .await
    });

    let Some(BridgeRequest::CallTool { request_id, .. }) = receiver.recv().await else {
        panic!("expected the call");
    };

    call.abort();

    assert_eq!(
        receiver.recv().await,
        Some(BridgeRequest::CancelCall { request_id })
    );
    assert_eq!(bridge.pending_count(), 0);
}

#[tokio::test]
async fn an_answered_call_is_not_cancelled() {
    let (sender, mut receiver) = mpsc::unbounded_channel::<BridgeRequest>();
    let bridge = Arc::new(WebviewToolBridge::new(move |request| {
        sender
            .send(request.clone())
            .map_err(|error| error.to_string())
    }));
    let responder = Arc::clone(&bridge);
    let webview = tokio::spawn(async move {
        if let Some(BridgeRequest::CallTool { request_id, .. }) = receiver.recv().await {
            responder.resolve(&request_id, BridgeReply::Ok { value: json!({}) });
        }

        receiver
    });

    let value = bridge
        .call_tool(ToolCall {
            name: "get_layer".into(),
            arguments: json!({}),
            client_name: None,
        })
        .await;
    let mut receiver = webview.await.expect("webview");

    assert!(value.is_ok());
    assert!(receiver.try_recv().is_err());
}

fn post(protocol: &str, body: Value) -> Request<Body> {
    Request::builder()
        .method("POST")
        .uri("/mcp")
        .header("host", "127.0.0.1:7430")
        .header("content-type", "application/json")
        .header("accept", "application/json, text/event-stream")
        .header("mcp-protocol-version", protocol)
        .body(Body::from(body.to_string()))
        .expect("request")
}

fn app() -> axum::Router {
    router(
        answering_bridge(echo_webview),
        ServerInstructions::new("Use NoSVG tools."),
        &start_request(McpServerExposure::Loopback),
        CancellationToken::new(),
    )
}

#[tokio::test]
async fn resources_are_advertised_listed_and_read_from_the_webview() {
    let initialize = json_body(
        app()
            .oneshot(legacy_post(json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2025-06-18",
                    "capabilities": {},
                    "clientInfo": { "name": "test-client", "version": "1.0.0" }
                }
            })))
            .await
            .expect("response"),
    )
    .await;
    let list = json_body(
        app()
            .oneshot(legacy_post(
                json!({ "jsonrpc": "2.0", "id": 2, "method": "resources/list" }),
            ))
            .await
            .expect("response"),
    )
    .await;
    let templates = json_body(
        app()
            .oneshot(legacy_post(
                json!({ "jsonrpc": "2.0", "id": 3, "method": "resources/templates/list" }),
            ))
            .await
            .expect("response"),
    )
    .await;
    let read = json_body(
        app()
            .oneshot(legacy_post(json!({
                "jsonrpc": "2.0",
                "id": 4,
                "method": "resources/read",
                "params": { "uri": "nosvg://project/files/fa1b2c3d4e5f6" }
            })))
            .await
            .expect("response"),
    )
    .await;

    assert!(initialize["result"]["capabilities"]["resources"].is_object());
    assert_eq!(list["result"]["resources"][0]["name"], json!("logo.svg"));
    assert_eq!(list["result"]["nextCursor"], json!("page-2"));
    assert_eq!(
        templates["result"]["resourceTemplates"][0]["uriTemplate"],
        json!("nosvg://project/files/{id}")
    );
    assert_eq!(read["result"]["contents"][0]["blob"], json!("iVBORw0KGgo="));
}

#[tokio::test]
async fn a_missing_resource_gets_the_code_of_the_clients_protocol_version() {
    let read = |id: u64| {
        json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": "resources/read",
            "params": {
                "uri": "nosvg://project/files/f000000000000",
                "_meta": {
                    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
                    "io.modelcontextprotocol/clientInfo": { "name": "modern-client", "version": "1.0.0" },
                    "io.modelcontextprotocol/clientCapabilities": {}
                }
            }
        })
    };
    let legacy = json_body(
        app()
            .oneshot(legacy_post(json!({
                "jsonrpc": "2.0",
                "id": 5,
                "method": "resources/read",
                "params": { "uri": "nosvg://project/files/f000000000000" }
            })))
            .await
            .expect("response"),
    )
    .await;
    let mut modern_request = post("2026-07-28", read(6));
    modern_request
        .headers_mut()
        .insert("mcp-method", "resources/read".parse().expect("header"));
    modern_request.headers_mut().insert(
        "mcp-name",
        "nosvg://project/files/f000000000000"
            .parse()
            .expect("header"),
    );
    let modern = json_body(app().oneshot(modern_request).await.expect("response")).await;

    assert_eq!(legacy["error"]["code"], json!(-32002));
    assert_eq!(modern["error"]["code"], json!(-32602));
}

#[tokio::test]
async fn bodies_up_to_the_upload_limit_are_taken() {
    let padded = |bytes: usize| {
        legacy_post(json!({
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": { "name": "add_project_file", "arguments": { "data": "x".repeat(bytes) } }
        }))
    };

    let within = app()
        .oneshot(padded(8 * 1024 * 1024))
        .await
        .expect("response");
    let over = app()
        .oneshot(padded(25 * 1024 * 1024))
        .await
        .expect("response");

    assert_eq!(within.status(), StatusCode::OK);
    assert_ne!(over.status(), StatusCode::OK);
}
