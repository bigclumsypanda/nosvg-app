import type { McpOpenProject } from "./McpOpenProject";

export interface McpProjectLifecycle
{
  current(): McpOpenProject | null;
  recent(): readonly { readonly name: string; readonly path: string }[];
  admit(path: string, purpose: "open" | "save"): Promise<{ readonly path: string; readonly exists: boolean }>;
  open(path: string): Promise<void>;
  create(name: string): Promise<void>;
  save(): Promise<string>;
  saveAs(path: string): Promise<string>;
}
