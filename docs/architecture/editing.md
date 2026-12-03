# Editing: draw order and drawing mode

## Sorting layers

Like sorting layers in game engines, a project keeps an ordered list of named draw slots (`ProjectFile.sortingLayers`, back to front, always holding `default`). Each semantic layer may set its own `sortingLayer`/`sortingOrder` in the frame manifest; unset values are inherited from the parent layer. Paint order is sorting layer → order in layer → tree position.

- The canonical `artwork.svg` keeps the user's layer tree. `DrawOrderCompiler` (`src/Domain/Sorting`) rewrites it into plain SVG paint order only on the way out, splitting a group into container shells when its parts paint in different slots.
- Canvas rasters, thumbnails, agent renders and every export go through `DrawOrderRendering`. Never reorder canonical SVG to express draw order, and never render or export frame artwork without it.
- The project list is edited only through `SortingLayerService` (Project panel, `set_sorting_layers` tool), so validation, reference cleanup and Undo are shared. Canvas picking follows paint order and each painted piece of a split group.

## Drawing mode

Drawing mode edits exactly one leaf layer at a time — a fresh sketch (brush button) or an existing layer (pencil button on the canvas toolbar, or "Edit in drawing mode" in the layer menu).

- `LayerEditSession` (`src/Domain/Editing`) owns the layer's SVG element tree while the mode is on, with a session-only `data-nosvg-edit-key` on every object. Everything the editor does not understand is kept verbatim, so an untouched object serializes exactly as it came in. Tools change the session; its own history backs Undo/Redo inside the mode.
- Leaving the mode (Done), saving or switching frames writes the layer back through `LayerEditCommitService` as one document transaction, reconciling the layer's parameters (current values follow hand recolors; controls whose shapes are gone are dropped and reported). The agent then reads plain SVG again, never the session.
- While a session is open the frame's `TransactionEngine.agentGate` refuses agent (`source: "ai"`) commits with a message for the model, and the frame tools check the same gate, for the chat and MCP clients alike. The mode cannot be entered while an agent works (`ProjectEditLock`).
