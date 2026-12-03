import type { EditorWorkspaceSlot } from "@/Views/Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";

export class FakeEditorWorkspace
{
  static create(overrides: Partial<EditorWorkspaceSlot> = {}): EditorWorkspaceSlot
  {
    return {
      view: "canvas",
      onViewChange: () => undefined,
      pages: { files: null, project: null, agent: null, providers: null, mcp: null, settings: null, about: null },
      ...overrides,
    };
  }
}
