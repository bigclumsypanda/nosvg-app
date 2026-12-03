import { OPTIONAL_FRAME_ID, POSITIVE_NUMBER, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import { AgentToolValidation } from "./AgentToolValidation";

export class ChatAttachmentToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "list_chat_attachments",
        description: "List the pictures, SVG files and documents the user attached to this chat, newest message last, with their attachment ids, sizes and whether they can be placed on the canvas.",
        inputSchema: AgentToolValidation.objectSchema({}),
        validateFields: () => null,
      }),
      AgentToolValidation.defineReadTool({
        name: "view_chat_attachment",
        description:
          "Look at one attachment of this chat again: returns the picture (an SVG file is shown rendered) with its exact name, type and size. Use it for attachments from earlier messages, which are not repeated in the conversation, and with region to look at a detail up close (grid adds rulers, pick reads exact colors).",
        inputSchema: AgentToolValidation.objectSchema({ attachmentId: STRING, ...MagnifierArguments.properties }, ["attachmentId"]),
        validateFields: (input) => AgentToolValidation.nonEmptyString(input["attachmentId"]) ? MagnifierArguments.validate(input) : "attachmentId must be an attachment id from list_chat_attachments",
      }),
      AgentToolValidation.defineTool({
        name: "place_chat_attachment",
        description:
          "Put a picture or SVG file the user attached into a frame as a new layer (an SVG becomes editable layers). Without a box it fills the parent layer's window (data-nosvg-clip-children, e.g. a TV screen) when the parent has one, otherwise it is centered at its own size. x, y, width and height give a box in frame coordinates instead; fit says how the attachment fills it.",
        inputSchema: AgentToolValidation.objectSchema({
          attachmentId: STRING,
          frameId: OPTIONAL_FRAME_ID,
          parentId: { type: "string", description: "Layer to place it in, e.g. the TV whose screen should show it. Omit for the frame root." },
          name: { type: "string", description: "Layer name in English; defaults to the file name." },
          x: { type: "number" },
          y: { type: "number" },
          width: POSITIVE_NUMBER,
          height: POSITIVE_NUMBER,
          fit: {
            type: "string",
            enum: ["contain", "cover", "stretch"],
            description: "contain: whole picture inside the box; cover: box fully covered (overflow cut by a window); stretch: distort to the box.",
          },
        }, ["attachmentId"]),
        validateFields: (input) => AgentToolValidation.checkMutationBase(input) ?? ChatAttachmentToolDefinitions.checkPlacement(input),
      }),
    ];
  }

  private static checkPlacement(input: Record<string, unknown>): string | null
  {
    if (!AgentToolValidation.nonEmptyString(input["attachmentId"])) {
      return "attachmentId must be an attachment id from list_chat_attachments";
    }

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
