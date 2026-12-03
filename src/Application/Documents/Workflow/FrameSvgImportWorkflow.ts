import { FrameSvgImportService } from "@/Application/Projects/ProjectFiles/Models/FrameSvgImportService";

import { FileDropClassifier } from "../FileDrop/FileDropClassifier";
import { FrameSvgImportPlanner } from "../Import/FrameSvgImportPlanner";
import { RasterLayerSvgBuilder } from "../Import/RasterLayerSvgBuilder";
import type { DocumentWorkflowService } from "../Interfaces/DocumentWorkflowService";
import type { FrameSvgImportWorkflowDependencies } from "../Interfaces/FrameSvgImportWorkflowDependencies";
import type { SvgImportRequest } from "../Interfaces/SvgImportRequest";
import type { FrameSvgImportSource } from "../Types/FrameSvgImportSource";
import { DocumentPathService } from "./DocumentPathService";
import { UnsupportedFileTypeError } from "./UnsupportedFileTypeError";

export class FrameSvgImportWorkflow
{
  static create(dependencies: FrameSvgImportWorkflowDependencies): Pick<DocumentWorkflowService, "importSvgIntoFrame" | "pickSvgPath">
  {
    const readSource = (source: FrameSvgImportSource): Promise<SvgImportRequest> => {
      if (source.kind === "content") {
        return Promise.resolve({ content: source.content, name: source.name });
      }

      if (source.kind === "raster") {
        return Promise.resolve({ content: RasterLayerSvgBuilder.build(source.image), name: source.name });
      }

      return dependencies.readSvgPath(source.path);
    };

    return {
      async importSvgIntoFrame(request)
      {
        const coordinator = dependencies.projectFiles.coordinator();

        if (coordinator === null) {
          throw new Error("no open project for frame import");
        }

        const plan = await FrameSvgImportPlanner.plan(dependencies.ingest, await readSource(request.source));

        return FrameSvgImportService.importInto(coordinator, {
          frameId: request.frameId,
          plan,
          anchor: request.anchor,
          bridgeCommit: request.bridgeCommit,
          aboveLayerId: request.aboveLayerId ?? null,
        });
      },

      async pickSvgPath()
      {
        const picked = dependencies.bridge.pickOpenSvg === undefined ? await dependencies.bridge.pickOpenDocument() : await dependencies.bridge.pickOpenSvg();

        if (picked === null) {
          return null;
        }

        const classified = FileDropClassifier.classifyMany([{ path: picked.path, name: DocumentPathService.baseName(picked.path) }])[0];

        if (classified?.classification !== "svg") {
          throw new UnsupportedFileTypeError();
        }

        return picked.path;
      },
    };
  }
}
