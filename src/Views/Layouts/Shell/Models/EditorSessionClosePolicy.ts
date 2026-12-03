import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

export class EditorSessionClosePolicy
{
  static needsClose(session: EditorSession): boolean
  {
    return (
      session.path === null || ["dirty", "saving", "save_failed"].includes(session.saveState.status)
    );
  }
}
