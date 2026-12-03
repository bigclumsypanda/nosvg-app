import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { PiImageAttachment } from "@/Application/Agents/Pi/Types/PiImageAttachment";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { ResolvedRunMentions } from "../Interfaces/ResolvedRunMentions";

export class MentionedFileImages
{
  static async collect(
    mentioned: ResolvedRunMentions["mentionedFiles"],
    files: ProjectFileToolDependencies,
    room: number,
  ): Promise<{ readonly images: readonly PiImageAttachment[]; readonly unattached: readonly string[] }>
  {
    const images: PiImageAttachment[] = [];
    const unattached: string[] = [];

    for (const mention of mentioned) {
      const file = files.files().find((candidate) => candidate.id === mention.id);
      const pictured = file !== undefined && (WorkspaceFiles.isImage(file) || WorkspaceFiles.isVector(file));

      if (!pictured) {
        continue;
      }

      if (images.length >= room) {
        unattached.push(`${file.name} (${file.id})`);

        continue;
      }

      try {
        const reading = await files.reader.read(file, 1);

        if (reading.kind === "document") {
          continue;
        }

        images.push({ mediaType: reading.mediaType, dataBase64: reading.dataBase64 });
      } catch {
        unattached.push(`${file.name} (${file.id})`);
      }
    }

    return { images, unattached };
  }
}
