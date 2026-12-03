import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { FileDropClassifier } from "../FileDrop/FileDropClassifier";
import type { DocumentDropHandlerDependencies } from "../Interfaces/DocumentDropHandlerDependencies";
import type { DocumentDropOutcome } from "../Interfaces/DocumentDropOutcome";
import type { DocumentDropRequest } from "../Interfaces/DocumentDropRequest";
import { DocumentPathService } from "./DocumentPathService";

export class DocumentDropHandler
{
  static async handle(request: DocumentDropRequest, dependencies: DocumentDropHandlerDependencies): Promise<DocumentDropOutcome>
  {
    const classified = FileDropClassifier.classifyMany(FileDropClassifier.deduplicate(request.inputs));

    const unsupportedNames = classified
      .filter((item) => item.classification === "unsupported")
      .map((item) => item.error ?? item.name);

    if (request.target === "chat-reference") {
      const references = classified
        .filter((item) => item.classification === "reference-image")
        .map((item) => item.path ?? item.name);

      return {
        action: references.length > 0 ? "references" : "none",
        session: null,
        transferRequests: [],
        referencePaths: references,
        queuedNames: [],
        unsupportedNames,
      };
    }

    const supported = classified.filter((item) => item.classification === "nosvg" || item.classification === "svg");

    const misplacedReferenceNames = classified
      .filter((item) => item.classification === "reference-image")
      .map((item) => item.name);

    const visibleUnsupported = [...unsupportedNames, ...misplacedReferenceNames];

    const first = supported[0];

    if (first === undefined) {
      return {
        action: "none",
        session: null,
        transferRequests: [],
        referencePaths: [],
        queuedNames: [],
        unsupportedNames: visibleUnsupported,
      };
    }

    if (
      first.path !== undefined
      && request.currentSession?.path !== null
      && request.currentSession?.path !== undefined
    ) {
      if (DocumentPathService.normalizePath(first.path) === DocumentPathService.normalizePath(request.currentSession.path)) {
        return {
          action: "already-open",
          session: request.currentSession,
          transferRequests: [],
          referencePaths: [],
          queuedNames: supported.slice(1).map((item) => item.name),
          unsupportedNames: visibleUnsupported,
        };
      }
    }

    if (first.path !== undefined) {
      const openSession = dependencies.findOpenSession(first.path);

      if (openSession !== undefined && !openSession.disposed) {
        return {
          action: "already-open",
          session: openSession,
          transferRequests: [],
          referencePaths: [],
          queuedNames: supported.slice(1).map((item) => item.name),
          unsupportedNames: visibleUnsupported,
        };
      }
    }

    if (first.path === undefined && first.content === undefined) {
      return {
        action: "none",
        session: null,
        transferRequests: [],
        referencePaths: [],
        queuedNames: supported.slice(1).map((item) => item.name),
        unsupportedNames: [...visibleUnsupported, first.name],
      };
    }

    const intoOpenPack = request.target === "editor" && dependencies.hasOpenProject?.() === true;

    if (first.classification === "svg" && intoOpenPack) {
      if (first.content !== undefined && dependencies.importSvgContentAsFrame !== undefined) {
        await dependencies.importSvgContentAsFrame(first.content, first.name);
      } else if (first.path !== undefined && dependencies.importSvgPathAsFrame !== undefined) {
        await dependencies.importSvgPathAsFrame(first.path);
      } else {
        const session = first.content !== undefined ? await dependencies.importSvgContent(first.content, first.name, request.project) : await dependencies.importSvgPath(first.path!, request.project);

        return {
          action: "imported",
          session,
          transferRequests: [],
          referencePaths: [],
          queuedNames: supported.slice(1).map((item) => item.name),
          unsupportedNames: visibleUnsupported,
        };
      }

      return {
        action: "imported",
        session: request.currentSession ?? null,
        transferRequests: [],
        referencePaths: [],
        queuedNames: supported.slice(1).map((item) => item.name),
        unsupportedNames: visibleUnsupported,
      };
    }

    const isSvgDrop = first.classification === "svg";
    let session: EditorSession;

    if (!isSvgDrop) {
      session = await dependencies.openDroppedPath(first.path!);
    } else if (first.content !== undefined) {
      session = await dependencies.importSvgContent(first.content, first.name, request.project);
    } else {
      session = await dependencies.importSvgPath(first.path!, request.project);
    }

    return {
      action: first.classification === "svg" ? "imported" : "opened",
      session,
      transferRequests: [],
      referencePaths: [],
      queuedNames: supported.slice(1).map((item) => item.name),
      unsupportedNames: visibleUnsupported,
    };
  }
}
