import { STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class PackToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "list_packs",
        description: "List every pack of the project with ids, names, frame counts and which one you work in.",
        inputSchema: AgentToolValidation.objectSchema({}),
        validateFields: () => null,
      }),
      AgentToolValidation.defineTool({
        name: "switch_pack",
        description: "Work in another pack of the project from now on (the app shows it too). Returns its frames; frame ids of the previous pack stop resolving.",
        inputSchema: AgentToolValidation.objectSchema({ packId: STRING }, ["packId"]),
        validateFields: (input) => AgentToolValidation.nonEmptyString(input["packId"]) ? null : "packId must be a pack id from list_packs",
      }),
    ];
  }
}
