import { NON_NEGATIVE_INTEGER, OPTIONAL_FRAME_ID, POSITIVE_NUMBER } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import { AgentToolValidation } from "./AgentToolValidation";

export class ProjectFileToolDefinitions
{
  private static readonly FILE = { type: "string", description: "File id (f3a9c01b2e4d1) or name from the turn context." };

  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "list_project_files",
        description: "List the project's files (pictures, SVG files, documents) with ids, names, kinds and sizes.",
        inputSchema: AgentToolValidation.objectSchema({
          query: { type: "string", description: "Part of a file name." },
          kind: { type: "string", enum: ["image", "vector", "document"] },
          offset: NON_NEGATIVE_INTEGER,
          limit: { type: "integer", minimum: 1, maximum: 200 },
        }),
        validateFields: (input) => AgentToolValidation.optionalNonEmptyString(input, "query"),
      }),
      AgentToolValidation.defineReadTool({
        name: "read_project_file",
        description:
          "Read one project file: a picture comes back as an image, an SVG as its sanitized markup plus a rendered image, a document as text in parts (pass part for the next). A picture arrives reduced; pass region to look at a detail up close (grid adds rulers, pick reads exact colors).",
        inputSchema: AgentToolValidation.objectSchema({ file: ProjectFileToolDefinitions.FILE, part: { type: "integer", minimum: 1 }, ...MagnifierArguments.properties }, ["file"]),
        validateFields: (input) => ProjectFileToolDefinitions.checkFile(input) ?? MagnifierArguments.validate(input),
      }),
      AgentToolValidation.defineTool({
        name: "place_project_file",
        description:
          "Put a project picture or SVG file into a frame as a new layer (an SVG becomes editable layers). Without a box it fills the parent's window (data-nosvg-clip-children) when it has one, otherwise it is centered at its own size; x, y, width and height give a box in frame coordinates, fit says how it fills the box.",
        inputSchema: AgentToolValidation.objectSchema({
          file: ProjectFileToolDefinitions.FILE,
          frameId: OPTIONAL_FRAME_ID,
          parentId: { type: "string", description: "Layer to place it in. Omit for the frame root." },
          name: { type: "string", description: "Layer name in English; defaults to the file name." },
          x: { type: "number" },
          y: { type: "number" },
          width: POSITIVE_NUMBER,
          height: POSITIVE_NUMBER,
          fit: { type: "string", enum: ["contain", "cover", "stretch"] },
        }, ["file"]),
        validateFields: (input) => AgentToolValidation.checkMutationBase(input) ?? ProjectFileToolDefinitions.checkFile(input) ?? ProjectFileToolDefinitions.checkPlacement(input),
      }),
      AgentToolValidation.defineTool({
        name: "save_image_from_url",
        description:
          "Save the picture a link points to (a URL a tool result gave) into the project's files; it is then an ordinary project file you read, place or send by id. PNG, JPEG, WebP, GIF and SVG are kept as they are, other picture formats become PNG.",
        hints: { openWorld: true },
        inputSchema: AgentToolValidation.objectSchema({
          url: { type: "string", description: "https:// link to the picture (http:// only on this computer)." },
          name: { type: "string", description: "File name; defaults to the link's file name. The extension follows the picture's type." },
        }, ["url"]),
        validateFields: (input) => ProjectFileToolDefinitions.checkUrl(input) ?? AgentToolValidation.optionalNonEmptyString(input, "name"),
      }),
    ];
  }

  private static checkUrl(input: Record<string, unknown>): string | null
  {
    const url = input["url"];

    return typeof url === "string" && /^https?:\/\//iu.test(url.trim()) ? null : "url must be an http(s) link";
  }

  private static checkFile(input: Record<string, unknown>): string | null
  {
    return AgentToolValidation.nonEmptyString(input["file"]) ? null : "file must be a file id or name from list_project_files";
  }

  private static checkPlacement(input: Record<string, unknown>): string | null
  {
    const box = ["x", "y", "width", "height"].filter((field) => input[field] !== undefined);

    if (box.length !== 0 && box.length !== 4) {
      return "give all of x, y, width and height for a target box, or none of them";
    }

    const invalidNumber = box.some((field) => typeof input[field] !== "number" || !Number.isFinite(input[field]));

    if (invalidNumber) {
      return "x, y, width and height must be finite numbers";
    }

    return AgentToolValidation.optionalNonEmptyString(input, "parentId") ?? AgentToolValidation.optionalNonEmptyString(input, "name");
  }
}
