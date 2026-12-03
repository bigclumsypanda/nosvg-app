import type { EditorCommand } from "../Types/EditorCommand";

export interface EditorCommandBus
{
  execute(command: EditorCommand): Promise<void>;

  isAvailable(command: EditorCommand): boolean;
}
