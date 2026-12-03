import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

import { InMemoryProjectFilePort } from "./Fakes/InMemoryProjectFilePort";

export type OpenProjectWithFrame = {
  readonly service: ReturnType<typeof ProjectFileServiceFactory.create>;
  readonly packId: PackId;
  readonly frameId: FrameId;
};

export function openProjectWithFrame(input: {
  readonly name?: string;
  readonly content?: { readonly manifest: NoSvgManifest; readonly artwork: string };
}): OpenProjectWithFrame
{
  const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
  service.createProject(input.name ?? "Site");
  const coordinator = service.coordinator();

  if (coordinator === null) {
    throw new Error("expected a coordinator");
  }

  const packId = coordinator.state.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  if (input.content === undefined) {
    const frameId = coordinator.state.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    return { service, packId, frameId };
  }

  const created = FrameCrudService.createFrameWithContent(coordinator, { packId, name: "Frame 1" }, {
    manifest: input.content.manifest,
    artwork: input.content.artwork,
    preview: null,
    references: {},
  });

  if (created.frameId === null) {
    throw new Error("expected a content frame");
  }

  const blankId = coordinator.state.packs[0]?.frameOrder.find((id) => id !== created.frameId);

  if (blankId !== undefined) {
    FrameCrudService.deleteFrame(coordinator, blankId);
  }

  return { service, packId, frameId: created.frameId };
}
