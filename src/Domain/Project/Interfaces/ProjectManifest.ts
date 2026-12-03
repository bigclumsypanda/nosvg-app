import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { FrameId } from "../Types/FrameId";
import type { PackId } from "../Types/PackId";
import type { ProjectId } from "../Types/ProjectId";
import type { FrameBackground } from "./FrameBackground";
import type { FrameRect } from "./FrameRect";
import type { FrameSettings } from "./FrameSettings";
import type { PackSettings } from "./PackSettings";
import type { ProjectSettings } from "./ProjectSettings";

export interface ProjectManifestPack
{
  readonly id: PackId;
  readonly name: string;
  readonly frameOrder: readonly FrameId[];
  readonly settings: PackSettings;
}

export interface ProjectManifestFrame
{
  readonly id: FrameId;
  readonly packId: PackId;
  readonly name: string;
  readonly rect: FrameRect;
  readonly background: FrameBackground;
  readonly settings: FrameSettings;
}

export interface ProjectManifest
{
  readonly format: { readonly id: "nosvg/project"; readonly version: number };
  readonly project: {
    readonly id: ProjectId;
    readonly name: string;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly packs: readonly ProjectManifestPack[];
  readonly frames: readonly ProjectManifestFrame[];
  // Absent in files written before sorting layers existed; read as `[Default]`.
  readonly sortingLayers?: readonly SortingLayer[];
  readonly projectSettings: ProjectSettings;
}
