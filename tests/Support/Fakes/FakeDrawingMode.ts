import { DRAWING_DEFAULT_COLOR, DRAWING_TOOL_PRESETS } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import { DRAWING_TOOL_OPTION_DEFAULTS } from "@/Views/Models/Editor/Drawing/Config/DrawingToolOptionsConfig";
import type { DrawingCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingCommands";
import type { DrawingModeController } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { DrawingNodeCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingNodeCommands";

export class FakeDrawingMode
{
  private static readonly noop = (): void => undefined;

  private static readonly commands: DrawingCommands = {
    selectAll: FakeDrawingMode.noop,
    duplicate: FakeDrawingMode.noop,
    remove: FakeDrawingMode.noop,
    reorder: FakeDrawingMode.noop,
    flip: FakeDrawingMode.noop,
    group: FakeDrawingMode.noop,
    ungroup: FakeDrawingMode.noop,
    toPath: FakeDrawingMode.noop,
    combine: FakeDrawingMode.noop,
    breakApart: FakeDrawingMode.noop,
    boolean: FakeDrawingMode.noop,
    simplify: FakeDrawingMode.noop,
    align: FakeDrawingMode.noop,
    nudge: FakeDrawingMode.noop,
    setPaint: FakeDrawingMode.noop,
    setVisible: FakeDrawingMode.noop,
    toggleLocked: FakeDrawingMode.noop,
    rename: FakeDrawingMode.noop,
    drop: FakeDrawingMode.noop,
    copy: FakeDrawingMode.noop,
    cut: FakeDrawingMode.noop,
    paste: FakeDrawingMode.noop,
    canPaste: () => false,
  };

  private static readonly nodes: DrawingNodeCommands = {
    setType: FakeDrawingMode.noop,
    insert: FakeDrawingMode.noop,
    remove: FakeDrawingMode.noop,
    removePlain: FakeDrawingMode.noop,
    nudge: FakeDrawingMode.noop,
    breakApart: FakeDrawingMode.noop,
    join: FakeDrawingMode.noop,
    toLines: FakeDrawingMode.noop,
    toCurves: FakeDrawingMode.noop,
  };

  static create(overrides: Partial<DrawingModeController> = {}): DrawingModeController
  {
    const base: DrawingModeController = {
      active: false,
      available: false,
      agentRunning: false,
      target: null,
      session: null,
      revision: 0,
      side: "left",
      isolation: true,
      tool: "pen",
      handActive: false,
      brush: { color: DRAWING_DEFAULT_COLOR, ...DRAWING_TOOL_PRESETS.pen },
      eraserWidth: DRAWING_TOOL_PRESETS.eraser.width,
      options: DRAWING_TOOL_OPTION_DEFAULTS,
      selection: [],
      nodeSelection: [],
      canUndo: false,
      canRedo: false,
      commands: FakeDrawingMode.commands,
      nodes: FakeDrawingMode.nodes,
      toggle: FakeDrawingMode.noop,
      editLayer: FakeDrawingMode.noop,
      editBlocker: () => null,
      startLayer: FakeDrawingMode.noop,
      flush: FakeDrawingMode.noop,
      setTool: FakeDrawingMode.noop,
      selectHand: FakeDrawingMode.noop,
      setBrush: FakeDrawingMode.noop,
      resetTool: FakeDrawingMode.noop,
      setOptions: FakeDrawingMode.noop,
      setSide: FakeDrawingMode.noop,
      setIsolation: FakeDrawingMode.noop,
      select: FakeDrawingMode.noop,
      selectNodes: FakeDrawingMode.noop,
      apply: FakeDrawingMode.noop,
      place: FakeDrawingMode.noop,
      addText: FakeDrawingMode.noop,
      undo: FakeDrawingMode.noop,
      redo: FakeDrawingMode.noop,
      notifyChanged: FakeDrawingMode.noop,
    };

    return Object.assign(base, overrides);
  }
}
