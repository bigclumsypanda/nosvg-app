import type { EditorWorkspaceView } from "../../Layout/Types/EditorWorkspaceView";
import type { EditorWorkspaceSlot } from "../Interfaces/EditorWorkspaceSlot";

export class WorkspaceViewAvailability
{
  static isAvailable(view: EditorWorkspaceView, pages: EditorWorkspaceSlot["pages"]): boolean
  {
    if (view === "canvas") {
      return true;
    }

    const page = pages[view];

    return page !== null && page !== undefined && page !== false;
  }

  static active(view: EditorWorkspaceView, pages: EditorWorkspaceSlot["pages"]): EditorWorkspaceView
  {
    return WorkspaceViewAvailability.isAvailable(view, pages) ? view : "canvas";
  }
}
