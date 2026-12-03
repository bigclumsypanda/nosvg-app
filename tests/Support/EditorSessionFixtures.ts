import { DEFAULT_EDITOR_OPEN_MODE } from "@/Application/Editor/Config/EditorDefaults";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { EditorSessionFactory } from "@/Application/Editor/Models/EditorSessionFactory";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import { FIXTURE_DOCUMENT_REVISION } from "./Config/EditorSessionFixtureConfig";
import type { OpenedEditorSessionInput } from "./Interfaces/OpenedEditorSessionInput";

export class EditorSessionFixtures
{
  static fromOpened(input: OpenedEditorSessionInput): EditorSession
  {
    const document = input.opened.document;

    if (document.manifest === null || document.artwork === null) {
      throw new Error("the opened fixture document is read-only");
    }

    input.store.registerDocument(input.documentId, input.opened.path, FIXTURE_DOCUMENT_REVISION, input.opened.fingerprint);

    const engine = new TransactionEngine({
      manifest: document.manifest,
      artwork: document.artwork,
      preview: document.preview,
      references: document.references,
      revision: FIXTURE_DOCUMENT_REVISION,
    });

    return EditorSessionFactory.create({
      documentId: input.documentId,
      engine,
      store: input.store,
      path: input.opened.path,
      metadata: {
        mode: input.opened.mode ?? DEFAULT_EDITOR_OPEN_MODE,
        project: input.project,
        importSummary: undefined,
        navigation: input.navigation ?? [],
      },
      ...(input.recovery === undefined ? {} : { recovery: input.recovery }),
      onDispose: undefined,
    });
  }
}
