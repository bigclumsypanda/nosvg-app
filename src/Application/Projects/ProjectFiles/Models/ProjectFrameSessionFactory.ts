import { DEFAULT_EDITOR_OPEN_MODE } from "@/Application/Editor/Config/EditorDefaults";
import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { EditorSessionFactory } from "@/Application/Editor/Models/EditorSessionFactory";

import type { ProjectFrameSessionInput } from "../Interfaces/ProjectFrameSessionInput";
import { FrameDocumentId } from "./FrameDocumentId";
import { ProjectFrameStoreAdapter } from "./ProjectFrameStoreAdapter";

export class ProjectFrameSessionFactory
{
  static create(input: ProjectFrameSessionInput): EditorSession
  {
    const coordinator = input.service.coordinator();

    if (coordinator === null) {
      throw new Error("no open project");
    }

    const state = coordinator.state;
    const frame = state.frames.find((candidate) => candidate.id === input.frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${input.frameId}'`);
    }

    const adapter = coordinator.adapterFor(input.frameId);
    const documentId = FrameDocumentId.toDocumentId(input.frameId);
    const store = new ProjectFrameStoreAdapter(input.service, input.port, input.frameId, coordinator.revision, input.indexSink);
    store.registerDocument(documentId, input.path, coordinator.revision);

    if (input.inheritProjectDirty === true) {
      store.inheritProjectDirty();
    }

    const project: EditorProjectContext = { id: state.id, name: state.name };

    return EditorSessionFactory.create({
      documentId,
      engine: adapter.engine,
      store,
      path: input.path,
      metadata: {
        mode: DEFAULT_EDITOR_OPEN_MODE,
        project,
        ...(input.importSummary === undefined ? {} : { importSummary: input.importSummary }),
        navigation: input.navigation ?? [],
      },
      ...(input.recovery === undefined ? {} : { recovery: input.recovery }),
      undoRedo: {
        get canUndo()
        {
          return coordinator.canUndo;
        },
        get canRedo()
        {
          return coordinator.canRedo;
        },
        undo: () => coordinator.undo(),
        redo: () => coordinator.redo(),
      },
      onDispose: input.onDispose,
    });
  }
}
