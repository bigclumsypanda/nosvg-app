import { InspectorEditCoordinator } from "../Inspector/Models/InspectorEditCoordinator";
import type { CreateEditorCommandBusOptions } from "./Interfaces/CreateEditorCommandBusOptions";
import type { EditorCommandBus } from "./Interfaces/EditorCommandBus";
import type { DeferredEditorCommand } from "./Types/DeferredEditorCommand";
import type { EditorCommand } from "./Types/EditorCommand";

export class EditorCommands implements EditorCommandBus
{
  private readonly options: CreateEditorCommandBusOptions;

  private constructor(options: CreateEditorCommandBusOptions)
  {
    this.options = options;
  }

  static create(options: CreateEditorCommandBusOptions): EditorCommandBus
  {
    return new EditorCommands(options);
  }

  isAvailable(command: EditorCommand): boolean
  {
    if (command === "export") {
      return this.options.onExport !== undefined;
    }

    if (command === "save-as") {
      return this.options.onSaveAs !== undefined;
    }

    if (command === "full-view") {
      return this.options.onToggleFullView !== undefined;
    }

    if (
      command === "zoom-out"
      || command === "zoom-reset"
      || command === "fit"
      || command === "zoom-in"
    ) {
      return this.options.onViewportCommand !== undefined;
    }

    return true;
  }

  async execute(command: EditorCommand): Promise<void>
  {
    if (command === "home") {
      await this.options.onNavigateHome();

      return;
    }

    if (command === "project") {
      await this.options.onNavigateProject();

      return;
    }

    if (command === "previous-document" || command === "next-document") {
      await this.options.onNavigateDocument(command === "previous-document" ? "previous" : "next");

      return;
    }

    if (command === "undo" || command === "redo" || command === "save") {
      // A live inspector preview holds the engine; land it first so Undo steps over it and Save writes what the user sees.
      InspectorEditCoordinator.for(this.options.session.engine).settle();
      await this.options.session.execute(command);

      return;
    }

    if (command === "save-as") {
      if (this.options.onSaveAs !== undefined) {
        await this.options.onSaveAs();
      }

      return;
    }

    if (command === "full-view") {
      if (this.options.onToggleFullView === undefined) {
        this.warnUnwiredCommand(command);
      } else {
        this.options.onToggleFullView();
      }

      return;
    }

    if (command === "export") {
      if (this.options.onExport === undefined) {
        this.warnUnwiredCommand(command);
      } else {
        await this.options.onExport();
      }

      return;
    }

    if (this.options.onViewportCommand === undefined) {
      this.warnUnwiredCommand(command);
    } else {
      this.options.onViewportCommand(command);
    }
  }

  private warnUnwiredCommand(command: DeferredEditorCommand): void
  {
    if (import.meta.env.DEV) {
      console.warn(`[nosvg] editor command "${command}" is not wired`);
    }
  }
}
