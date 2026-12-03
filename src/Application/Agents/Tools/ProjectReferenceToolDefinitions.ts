import { PROJECT_REFERENCE_LIMITS, PROJECT_REFERENCE_LIST_PAGING } from "@/Application/Projects/References/Config/ProjectReferenceLimits";

import { MAX_REFERENCE_QUERY_LENGTH } from "../Config/ProjectResourceToolConfig";
import { NON_NEGATIVE_INTEGER, OPTIONAL_STRING, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import { AgentToolValidation } from "./AgentToolValidation";

export class ProjectReferenceToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "list_references",
        description:
          "Browse or search the project's reference images. Returns names and descriptions only (no pixels) in library order, with paging. Use `query` to filter by words in the name or description, then call get_reference with an exact name to view one.",
        inputSchema: AgentToolValidation.objectSchema({
          query: OPTIONAL_STRING,
          offset: NON_NEGATIVE_INTEGER,
          limit: { type: "integer", minimum: 1, maximum: PROJECT_REFERENCE_LIST_PAGING.maxLimit },
        }),
        validateFields: (input) => {
          const query = input["query"];

          if (query !== undefined && (typeof query !== "string" || query.length > MAX_REFERENCE_QUERY_LENGTH)) {
            return `query must be a string of at most ${MAX_REFERENCE_QUERY_LENGTH} characters`;
          }

          return null;
        },
      }),
      AgentToolValidation.defineReadTool({
        name: "get_reference",
        description:
          "View one project reference image by its exact name from list_references; pass region to look at a detail up close (grid adds rulers, pick reads exact colors). The image is visual guidance (style, palette, proportions, subject) chosen by the user — it is not a task and not something to copy verbatim unless the user asks.",
        inputSchema: AgentToolValidation.objectSchema({ name: STRING, ...MagnifierArguments.properties }, ["name"]),
        validateFields: (input) => {
          const name = input["name"];

          if (!AgentToolValidation.nonEmptyString(name) || name.length > PROJECT_REFERENCE_LIMITS.maxNameLength) {
            return `name must be a non-empty string of at most ${PROJECT_REFERENCE_LIMITS.maxNameLength} characters`;
          }

          return MagnifierArguments.validate(input);
        },
      }),
    ];
  }
}
