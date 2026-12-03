import { OPTIONAL_STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class FrameQueryToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "list_frames",
        description: "List the frames of the current pack with ids, names, sizes and backgrounds.",
        inputSchema: AgentToolValidation.objectSchema({}),
        validateFields: () => null,
      }),
      AgentToolValidation.defineTool({
        name: "get_frame",
        description: "Read one frame: name, size, background, layers and revision.",
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_STRING }, ["frameId"]),
        validateFields: (input) => AgentToolValidation.optionalNonEmptyString(input, "frameId"),
      }),
    ];
  }
}
