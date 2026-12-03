import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

export class ExportBackgroundResolver
{
  static resolve(preferences: EditorSession["engine"]["manifest"]["export"]): RenderBackground
  {
    const background = preferences?.background;

    return background?.transparent !== false || background.color === undefined ? { kind: "transparent" } : { kind: "solid", color: background.color };
  }
}
