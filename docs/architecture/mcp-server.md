# MCP server (MCP mode)

The chat header's **MCP mode** starts a local MCP server that offers external clients the agent's tool set ([agent-tools.md](agent-tools.md)).

## Protocol boundary

- Rust (`src-tauri/src/mcp_server`) is protocol only: the official `rmcp` SDK serves stateless Streamable HTTP, every `tools/list`/`tools/call` is proxied to the webview, and an abandoned call becomes a `cancelCall` event. No tool, schema or agent logic lives in Rust (guarded by `tests/Support/pi-runtime-boundary.test.ts`).
- There is no authentication: exposure (loopback or the local network) is the only access control, and what a client may do is decided where it runs.
- The user can switch individual tools off for MCP clients (`McpServerPreference.disabledTools`); a disabled tool disappears from `tools/list` and its calls are refused. This filters the shared set, it never forks it.

## MCP-only tools

- `get_project_context` returns what the agent gets inline — project instructions, skills, reference guidance (`PiPromptBuilder.projectSections`) and the turn context (`TurnContextBuilder`) — plus one line on where the project is kept (`McpProjectFileLine`). When the agent's system prompt or turn context changes, update `get_project_context` in the same change; when `AgentInstructions.ts` changes, check `McpServerInstructionsBuilder` / `McpServerInstructions.ts`.
- `export_frame` returns the finished asset of a frame or layer (clean SVG text or a PNG, bounded by `MCP_EXPORT_LIMITS`, embedded bitmaps kept verbatim). `export_frame_to_project` keeps it as a project file instead (a write tool, left out of read-only selections).
- `add_project_file` takes a client's file as an inline `data:` URI (no other scheme) into the project's library through `WorkspaceFileService` (content check, dedup, one Undo step, bound to the project open when the call started).
- Project files are read-only MCP resources (`nosvg://project/files/{id}`, `McpServerResourceService`), hidden while `read_project_file` is off for MCP clients. MCP results naming files carry `resource_link` blocks (`McpServerResultMapper` only; Pi content stays text and images).

## Without a project

MCP works right after NoSVG starts: the tool set lists the full catalogue, `get_project_context` names the recent project files, the editing tools say a project must be opened, and `open_project`/`create_project`/`save_project` (`McpProjectLifecycleTools` over `McpProjectLifecycleAdapter`) work in every state.

- Open and create never replace a project with unsaved changes. A path a client names is admitted natively like a dialog pick but only for that one `.nosvg` file (`project_file.grant_assistant`: absolute, no `..`, opened files must exist, a save target gets `.nosvg`); an existing file is replaced only with `overwrite`.
- While a project opens (`HomeService.opening`, `ProjectOpeningWatch`, at most 30 s) every tool answers that NoSVG is still opening and nothing changed.

## Project MCP servers

The project's switched-on MCP servers ([agent-library.md](agent-library.md)) reach both transports as `mcp_<server>_<tool>`: the chat through `McpToolAdapter`, MCP clients through `ProjectMcpToolExposure` over the same `RemoteMcpManager` bindings — for MCP clients only while the user shares them (`McpServerPreference.shareProjectServers`, off by default, never stored in a project). A stored `requireToken` from 0.2.x is read and ignored.

- Calls run beside the serial document queue (`ProjectMcpToolCaller`, bounded concurrency, abortable through `cancelCall`).
- Single tools are switched in the server's row (`allowedTools`/`deniedTools`, `McpToolPolicy`). Editing the project never reconnects a server whose connection settings did not change (`RemoteMcpManager.activate` reconciles in place).
- A server that drops is `reconnecting`: it keeps its last tools and retries with growing pauses (`McpServerRecovery`, `MCP_RECONNECT`); a call or a new chat turn (`RemoteMcpManager.recover`) retries at once. Automatic attempts never open an OAuth sign-in (`McpSignInRequiredError` → `error`).
- Every file a result carries is kept in the project's files (`McpResultFiles`, `McpResultFileLibrary`) and the model is told the file ids; chat cards show them from the library (`ToolFilePreviews`). Pictures reach the model whole as PNG or JPEG (`McpModelPictures` converts other formats; the kept file stays as sent).
- A `nosvg-image:file/<fileId>` or `nosvg-image:render/<frameId>[/<layerId>]` argument value (optionally `?as=data-uri|base64|mime`) is replaced with the picture before the call (`McpImageArguments`, `ProjectMcpImageSource`, `McpFrameExporter.picture`); tool descriptions lead with their picture fields (`McpImageFields`). The model never handles the bytes.
