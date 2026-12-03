import type { DocumentExportTransferDependencies } from "../Interfaces/DocumentExportTransferDependencies";
import type { DocumentExportTransferMethods } from "../Types/DocumentExportTransferMethods";

export class DocumentExportTransferFactory
{
  static create(dependencies: DocumentExportTransferDependencies): DocumentExportTransferMethods
  {
    const { bridge, svgExporter } = dependencies;

    return {
      async closeDocument(session, decision, stopGeneration)
      {
        if (decision === "cancel") {
          return false;
        }

        if (stopGeneration !== undefined) {
          await stopGeneration();
        }

        if (decision === "save") {
          const outcome = await session.execute("save");

          if (outcome === null) {
            return false;
          }
        }

        session.dispose();

        return true;
      },

      saveDocument(session)
      {
        return session.execute("save");
      },

      saveAsDocument(session, options?)
      {
        return session.saveAs(options === undefined ? {} : { suggestedName: options.suggestedName });
      },

      exportSvgDocument(session, options)
      {
        return svgExporter.exportSvg({
          snapshot: options?.snapshot ?? session.engine.snapshot(session.documentId),
          suggestedName: options?.suggestedName ?? session.title,
          signal: options?.signal,
          isCurrent: options?.isCurrent,
          onProgress: options?.onProgress,
        });
      },

      exportPngDocument(request)
      {
        return svgExporter.exportPng(request);
      },

      exportSelection(request)
      {
        return svgExporter.exportSelection(request);
      },

      async revealDocument(path)
      {
        if (bridge.registerKnownDocument !== undefined) {
          await bridge.registerKnownDocument(path);
        }

        if (bridge.revealInFolder === undefined) {
          throw new Error("document reveal is unavailable");
        }

        await bridge.revealInFolder(path);
      },
    };
  }
}
