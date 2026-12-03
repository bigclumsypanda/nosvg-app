import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";

import { REFERENCES_DISABLED } from "../Config/ProjectResourceToolConfig";
import type { AgentProjectReferences } from "../Interfaces/AgentProjectReferences";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { MagnifiedPictureOutcome } from "../Models/MagnifiedPictureOutcome";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import type { NoSvgToolInput } from "../Types/NoSvgToolInput";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class ProjectReferenceToolHandlers
{
  static list(references: AgentProjectReferences, input: NoSvgToolInput): Promise<NoSvgToolOutcome>
  {
    if (!references.isEnabled()) {
      return Promise.resolve({ ok: false as const, error: REFERENCES_DISABLED });
    }

    const page = references.list({
      ...(typeof input["query"] === "string" ? { query: input["query"] } : {}),
      ...(typeof input["offset"] === "number" ? { offset: input["offset"] } : {}),
      ...(typeof input["limit"] === "number" ? { limit: input["limit"] } : {}),
    });

    return Promise.resolve({
      ok: true as const,
      summary: `Found ${page.total} reference(s)`,
      data: {
        total: page.total,
        offset: page.offset,
        nextOffset: page.nextOffset,
        references: page.items.map((item) => ({ name: item.name, description: item.description, width: item.width, height: item.height })),
      },
    });
  }

  static async get(references: AgentProjectReferences, input: NoSvgToolInput, magnifier: PictureMagnifier | null): Promise<NoSvgToolOutcome>
  {
    if (!references.isEnabled()) {
      return { ok: false, error: REFERENCES_DISABLED };
    }

    const name = String(input["name"]);
    const found = references.load(name);

    if (found === null) {
      return { ok: false, error: `reference '${name}' does not exist; call list_references to see the available names` };
    }

    const request = MagnifierArguments.request(input);

    if (request !== null) {
      if (magnifier === null) {
        return { ok: false, error: "references cannot be magnified here; call get_reference without region, grid or pick" };
      }

      try {
        const source = { kind: "raster", bytes: found.image.bytes, mediaType: found.image.mediaType } as const;
        const details = { referenceId: found.summary.id, name: found.summary.name, description: found.summary.description };

        return MagnifiedPictureOutcome.create(found.summary.name, details, await magnifier.magnify(source, request));
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    }

    return {
      ok: true,
      summary: `Loaded reference '${found.summary.name}'`,
      data: {
        referenceId: found.summary.id,
        name: found.summary.name,
        description: found.summary.description,
        width: found.image.width,
        height: found.image.height,
        image: {
          mediaType: found.image.mediaType,
          dataBase64: DocumentReadEncoding.encodeBase64(found.image.bytes),
          width: found.image.width,
          height: found.image.height,
        },
      },
    };
  }
}
