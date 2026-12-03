# Agent tools

NoSVG exposes one tool set twice: to the embedded Pi agent (chat) and to external clients through the local MCP server ([mcp-server.md](mcp-server.md)). Both offer the same tools with the same behavior.

## One factory

- The tool set is assembled in exactly one place: `src/Application/Agents/Tools/AgentToolSetFactory.ts`. The chat runner (`PiDocumentAgentRunner`) and the MCP server (`McpServerToolSetProvider`) both build from it and execute through `NoSvgToolExecutorFactory`, so validation, Pack isolation, revision safety and Undo history are shared. Never register a tool only in the runner or only in the MCP path: add it to the factory and to `AgentToolNames.ts`.
- Results reach both transports through `ToolResultContentBuilder`; argument cleanup goes through `PiToolArgumentNormalizer`. MCP tool annotations come from each definition (`kind` → `readOnlyHint`, `hints.destructive`/`hints.openWorld`), never from the tool's name.
- There is no automatic parity check beyond `tests/Views/Models/Chat/McpServer/McpServerController.test.ts` (MCP list = MCP-only tools + agent list); review parity by hand whenever tools, prompts or the turn context change.

## Tool groups

- **Project file tools** (`PROJECT_FILE_TOOL_NAMES`: `list_project_files`, `read_project_file`, `place_project_file`, `save_image_from_url` — the picture a link points to, kept as a file, other raster formats converted to PNG) belong to the shared scoped set (`ScopedToolSetDependencies.projectFiles`), with `PROJECT_FILE_INSTRUCTIONS` in the chat system prompt and the MCP server instructions. In a project chat a sent attachment becomes a project file (`DocumentChatAttachmentAdapter.send` → `WorkspaceFileSink`, `ChatAttachmentRef.fileId`) only while **Chat attachments** is on in the Files tab (`AppPreferenceValue.filesPage.chatAttachmentsInFiles`, off by default, decided when the attachment is added); otherwise it stays with its chat and the chat attachment tools reach it.
- **Chat-only tools**: the inquiry tools (`CHAT_INQUIRY_TOOL_NAMES`: `ask_question`, `offer_options` — a question with up to 3 answers, or 2–4 visual variants as sanitized SVG previews; the tool waits on `AgentInquiries`, `AgentInquiryPanel` shows it above the composer; guidance under the `asking-the-user` system section) and the attachment tools (`CHAT_ATTACHMENT_TOOL_NAMES`: `list_chat_attachments`, `view_chat_attachment`, `place_chat_attachment`). The attachment tools remain for standalone documents and for project chats that hold attachments without `fileId`; `PiDocumentAgentRunner` adds them (via `ChatAttachmentToolSet`) on top of the factory set and their guidance (`CHAT_ATTACHMENT_INSTRUCTIONS`) goes only into the chat system prompt. Picture placement — attachments and project files alike — goes through `ImageSourcePlacer` (sanitizer, revision safety, one Undo step).
- **MCP-only tools** (`MCP_SERVER_ONLY_TOOL_NAMES`): `get_project_context`, `export_frame`, `export_frame_to_project`, `add_project_file`, `open_project`, `create_project`, `save_project`. See [mcp-server.md](mcp-server.md).
- **Packs**: both transports work in the Pack the app has active and follow it (`LiveRunScope`; a run stays bound to its project). `list_packs` and `switch_pack` (`PackToolFactory`) move between the project's Packs; `switch_pack` makes the target active for the run at once (`useAgentRuntimes` holds it until the shell shows it), without the edit lock that holds the user's own Pack switches. Chats belong to the project, not a Pack (`ScopedChatSessionState` lists by project; a thread records the Pack it was started in).

## Editing behavior

- Batch edits keep what applies: `patch_layer` and `edit_layer_shapes` land the edits that find their place as one Undo step and return the rest under `notApplied` with reasons (`LayerFragmentPatcher`/`LayerShapeEditor.applyKeepingValid`); with none landing, or a result that does not validate, nothing changes.
- `edit_layer_shapes` makes a line thinner or thicker in place (`thickness`: a stroked shape's `stroke-width`, or a filled path offset on both edges through Clipper2, `PathOffset`). A shape it inserts or replaces in the current color of one of the layer's color controls is bound to that control (`ParameterColorAdoption`).
- `render_layer`'s `highlight` effect paints the shapes named by id and fades the rest, and reports each one's box and line width (`LineWidth`). `render_layer` renders on a light checkerboard (`RenderTransparencyBackdrop`): image inputs drop alpha onto black, which hid dark line art.
- `update_layer_attributes` `transform: "none"` takes a move or turn back; a scale there warns that the lines scaled too (`lines-scaled`, with the thickness factor that keeps their width).

## Edit lock

While an agent works — a chat turn (`EditLockingAgentRunner`) or an MCP client's edits in a row and 10 s after (`McpServerEditLockHold`; read-only calls hold nothing) — `ProjectEditLock` (`Views/Providers/EditLock`, `useEditLock`) holds the user's edits: canvas, layer tree, inspector fields (`EditLockFieldset`), files, sorting layers, frame imports, Undo/Redo and Pack switches wait; viewing, selecting, moving between frames, the layers' eye and lock, export and navigation stay. `EditLockChip` says why. The agent itself is never held back.

## Optional agent features

The Agent page's **Agent tools** section (`AgentFeaturesSection`) stores `AppPreferenceValue.experimental` (registry `Application/Preferences/Config/ExperimentalFeatures.ts`). All are off by default. A feature declares its tools and guidance in `Application/Agents/Config/ExperimentalAgentContributions.ts`; `ExperimentalAgentFeatures` adds them to the factory set, the system prompt, `get_project_context` and the MCP server instructions only while the switch is on, and a tool bound before its feature was switched off refuses to run. The MCP server page hides tools of features that are off.

## Outline tracing

Feature `assistedVectorization` contributes `trace_outlines`, `get_trace_regions`, `import_trace` and `compare_with_source` (`Application/Agents/Vectorization`) to Pack-scoped runs. The tools call the native engine through `VectorizationEnginePort` (`vectorize.*`); the model works with short trace handles and region ids while the geometry stays in `TraceSessionStore`, shared by the chat and MCP clients.

- The engine traces line art only (vtracer binary clustering, `vectorize/lines.rs`): a picture's dark lines and solid dark parts; where a picture has a lighter second dark tone, only the ink tone and its blended edge.
- Every area the lines enclose becomes a paper-white `area` region beneath them, with `shows` (the picture's color there) as a hint (`vectorize/areas.rs`). Everything under the lines goes to the nearest area, so a pinhole or notch never shows the background.
- The scene graph's `over` counts only overlaps a region shows (`vectorize/graph.rs`). Where a line stops inside an area the trace lists its `ends` and suggests `closes` that split the area (`vectorize/ends.rs`, `vectorize/closes.rs`).
- `import_trace` goes through `FrameSvgImportOperations.adopt` (one Undo step, color parameters per layer). Areas import as paper; a group's `fill` colors its areas of its main color. Every area gets a thin edge in its own color so parts meeting across a close leave no seam. Line regions no group names are split among the groups (`TraceOutlineSharing.auto` over `vectorize.share_outline`, `vectorize/share.rs`), so each part moves, hides and recolors with its own outline.
- An import a 0.3.x build traced with an older profile is recognized by its `profile` flag and not matched region by region.
- A trace of more than `VECTORIZATION_LIMITS.detailedRegions` regions is reported as too detailed to import. An import names the areas it left white where the picture shows a color (`TracePaperWarning`); `compare_with_source` lists what is still `unfinished` (`TraceUnfinishedAreas`).
