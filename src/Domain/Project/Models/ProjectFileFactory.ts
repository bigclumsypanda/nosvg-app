import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import type { Frame } from "../Interfaces/Frame";
import type { NewProjectFileInput } from "../Interfaces/NewProjectFileInput";
import type { ProjectFile } from "../Interfaces/ProjectFile";
import type { FrameId } from "../Types/FrameId";
import type { PackId } from "../Types/PackId";
import { FrameIdFactory } from "./FrameIdFactory";
import { PackIdFactory } from "./PackIdFactory";
import { ProjectIdFactory } from "./ProjectIdFactory";

export class ProjectFileFactory
{
  static create(input: NewProjectFileInput = {}): ProjectFile
  {
    const now = (input.now ?? (() => new Date().toISOString()))();
    const projectId = ProjectIdFactory.create();
    const packId = PackIdFactory.create();
    const frameId = FrameIdFactory.create();
    const projectName = ProjectFileFactory.cleanName(input.name) ?? "Untitled project";
    const packName = ProjectFileFactory.cleanName(input.packName) ?? "Pack 1";
    const frameName = ProjectFileFactory.cleanName(input.frameName) ?? "Frame 1";
    const width = input.frameWidth ?? 800;
    const height = input.frameHeight ?? 600;

    const frame = ProjectFileFactory.createFrame({ frameId, packId, frameName, width, height, now });

    return {
      id: projectId,
      name: projectName,
      createdAt: now,
      updatedAt: now,
      packs: [
        {
          id: packId,
          name: packName,
          frameOrder: [frameId],
          settings: { updatedAt: now },
        },
      ],
      frames: [frame],
      sortingLayers: SortingLayerCatalog.defaults(),
      projectSettings: {},
      agentConfiguration: {
        instructions: { markdown: "", enabled: true, updatedAt: null },
        skills: [],
        skillsEnabled: false,
        mcpServers: [],
        librarySwitches: { skills: {}, mcpServers: {} },
        references: { enabled: false, items: [] },
      },
      files: [],
    };
  }

  static createFrame(input: {
    readonly frameId: FrameId;
    readonly packId: PackId;
    readonly frameName: string;
    readonly width: number;
    readonly height: number;
    readonly now: string;
  }): Frame
  {
    const manifest: NoSvgManifest = {
      format: { id: "nosvg/document", version: 1 },
      document: {
        uuid: input.frameId,
        name: input.frameName,
        createdAt: input.now,
        updatedAt: input.now,
      },
      canvas: {
        viewBox: { minX: 0, minY: 0, width: input.width, height: input.height },
        width: input.width,
        height: input.height,
        preserveAspectRatio: "xMidYMid meet",
        units: "px",
      },
      layers: { [BASE_LAYER_ID]: { name: BaseLayer.baseLayerName({ document: { name: input.frameName } }) } },
    };

    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${input.width} ${input.height}"><g data-nosvg-id="${BASE_LAYER_ID}" id="${BASE_LAYER_ID}"></g></svg>`;

    return {
      id: input.frameId,
      packId: input.packId,
      name: input.frameName,
      rect: { x: 0, y: 0, width: input.width, height: input.height },
      background: { mode: "solid", color: "#ffffff" },
      settings: { updatedAt: input.now },
      content: { manifest, artwork, preview: null, references: {} },
    };
  }

  private static cleanName(name: string | undefined): string | null
  {
    if (name === undefined) {
      return null;
    }

    const trimmed = name.trim();

    return trimmed.length > 0 ? trimmed : null;
  }
}
