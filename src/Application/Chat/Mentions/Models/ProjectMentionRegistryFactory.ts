import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { MentionableFrame } from "../Interfaces/MentionableFrame";
import type { MentionableLayer } from "../Interfaces/MentionableLayer";
import type { MentionableReference } from "../Interfaces/MentionableReference";
import { FileMentionProvider } from "./FileMentionProvider";
import { FrameMentionProvider } from "./FrameMentionProvider";
import { LayerMentionProvider } from "./LayerMentionProvider";
import { MentionableLayerProjector } from "./MentionableLayerProjector";
import { MentionProviderRegistry } from "./MentionProviderRegistry";
import { ReferenceMentionProvider } from "./ReferenceMentionProvider";

export class ProjectMentionRegistryFactory
{
  static create(project: ProjectFile): MentionProviderRegistry
  {
    const frames: MentionableFrame[] = [];
    const layers: MentionableLayer[] = [];
    const frameById = new Map(project.frames.map((frame) => [frame.id, frame]));

    for (const pack of project.packs) {
      for (const frameId of pack.frameOrder) {
        const frame = frameById.get(frameId);

        if (frame === undefined) {
          continue;
        }

        frames.push({ id: frame.id, packId: frame.packId, name: frame.name, width: frame.rect.width, height: frame.rect.height });

        try {
          layers.push(...MentionableLayerProjector.project(frame, SvgTreeParser.parse(frame.content.artwork), frame.content.manifest));
        } catch {
        }
      }
    }

    let references: MentionableReference[];

    if (project.agentConfiguration.references.enabled) {
      references = [...project.agentConfiguration.references.items].sort((left, right) => left.position - right.position).map((reference) => ({
        id: reference.id,
        projectId: project.id,
        name: reference.name,
        description: reference.description,
        width: reference.width,
        height: reference.height,
      }));
    } else {
      references = [];
    }

    return new MentionProviderRegistry([
      new FrameMentionProvider(frames),
      new LayerMentionProvider(layers),
      new ReferenceMentionProvider(references),
      new FileMentionProvider(project.files.map((file) => ({ id: file.id, projectId: project.id, name: file.name, kind: WorkspaceFiles.typeOf(file)?.kind ?? "document" }))),
    ]);
  }
}
