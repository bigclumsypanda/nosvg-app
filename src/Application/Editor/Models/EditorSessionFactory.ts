import type { SaveOutcome } from "@/Application/Documents/Interfaces/SaveOutcome";
import type { TransactionEvent } from "@/Domain/Transactions/Engine/Types/TransactionEvent";

import type { CreateEditorSessionOptions } from "../Interfaces/CreateEditorSessionOptions";
import type { EditorSession } from "../Interfaces/EditorSession";

export class EditorSessionFactory
{
  static create(options: CreateEditorSessionOptions): EditorSession
  {
    const listeners = new Set<() => void>();
    let disposed = false;
    let lastPersistedAt = options.engine.manifest.document.updatedAt;

    function scheduleRecoverySnapshot(): void
    {
      if (options.recovery === undefined) {
        return;
      }

      const snapshot = options.engine.snapshot(options.documentId);
      const saveState = options.store.getSaveState(options.documentId);

      options.recovery.scheduleSnapshot({
        documentId: options.documentId,
        canonicalPath: options.store.canonicalPath(options.documentId) ?? options.path,
        revision: snapshot.revision,
        persistedRevision: saveState.persistedRevision,
        savedAt: lastPersistedAt,
        manifest: snapshot.manifest,
        artwork: snapshot.artwork,
        preview: snapshot.preview,
        references: snapshot.references,
      });
    }

    const notify = (): void => {
      for (const listener of [...listeners]) {
        listener();
      }
    };

    const onTransaction = (event: TransactionEvent): void => {
      if (event.type === "committed" || event.type === "undone" || event.type === "redone") {
        options.store.noteEdit(options.documentId, options.engine.revision);
        scheduleRecoverySnapshot();
      }

      notify();
    };

    const unsubscribeEngine = options.engine.subscribe(onTransaction);

    async function save(): Promise<SaveOutcome>
    {
      const pending = options.store.saveDocument(options.engine.snapshot(options.documentId));
      notify();

      try {
        const outcome = await pending;
        lastPersistedAt = new Date().toISOString();

        return outcome;
      } finally {
        notify();
      }
    }

    async function saveAs(saveOptions: {
      readonly suggestedName?: string;
    } = {}): Promise<SaveOutcome | null>
    {
      const pending = options.store.saveAsDocument(
        options.engine.snapshot(options.documentId),
        saveOptions.suggestedName === undefined ? undefined : {
          suggestedName: saveOptions.suggestedName,
        },
      );

      notify();

      try {
        const outcome = await pending;

        if (outcome !== null) {
          lastPersistedAt = new Date().toISOString();
        }

        return outcome;
      } finally {
        notify();
      }
    }

    return {
      documentId: options.documentId,
      engine: options.engine,
      metadata: options.metadata,
      get title()
      {
        return options.engine.manifest.document.name;
      },
      get path()
      {
        return options.store.canonicalPath(options.documentId) ?? options.path;
      },
      get canSave()
      {
        const saveState = options.store.getSaveState(options.documentId);

        return saveState.status === "dirty" || saveState.status === "save_failed";
      },
      get canUndo()
      {
        return options.undoRedo?.canUndo ?? options.engine.canUndo;
      },
      get canRedo()
      {
        return options.undoRedo?.canRedo ?? options.engine.canRedo;
      },
      get disposed()
      {
        return disposed;
      },
      get saveState()
      {
        return options.store.getSaveState(options.documentId);
      },
      subscribe(listener)
      {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      async execute(command)
      {
        if (command === "save") {
          if (options.store.canonicalPath(options.documentId) === null) {
            return saveAs();
          }

          return save();
        }

        if (command === "undo") {
          if (options.undoRedo !== undefined) {
            options.undoRedo.undo();
          } else {
            options.engine.undo();
          }

          return;
        }

        if (options.undoRedo !== undefined) {
          options.undoRedo.redo();

          return;
        }

        options.engine.redo();
      },
      saveAs,
      dispose()
      {
        if (disposed) {
          return;
        }

        disposed = true;
        unsubscribeEngine();
        listeners.clear();
        options.onDispose?.();
      },
    };
  }
}
