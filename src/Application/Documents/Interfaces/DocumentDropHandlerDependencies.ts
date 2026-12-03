import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

export interface DocumentDropHandlerDependencies
{
  readonly importSvgContent: (content: string, name: string, project?: EditorProjectContext) => Promise<EditorSession>;
  readonly importSvgPath: (path: string, project?: EditorProjectContext) => Promise<EditorSession>;
  readonly importSvgContentAsFrame?: (content: string, name: string) => Promise<{ readonly frameId: string }>;
  readonly importSvgPathAsFrame?: (path: string) => Promise<{ readonly frameId: string }>;
  readonly hasOpenProject?: () => boolean;
  readonly openDroppedPath: (path: string) => Promise<EditorSession>;
  readonly findOpenSession: (path: string) => EditorSession | undefined;
}
