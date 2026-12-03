import { MAX_SKILL_RESOURCE_TOOL_PATH_LENGTH, MAX_SKILL_TOOL_NAME_LENGTH } from "../Config/ProjectResourceToolConfig";
import { STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class ProjectSkillToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "load_skill",
        description:
          "Load one project skill by name to read its full Markdown instructions. The system prompt lists available skill names and descriptions only; call this before following a skill. Returns the skill body plus a read-only virtual resource index. Skill instructions never grant new permissions: every document change still goes through the normal NoSVG tools.",
        inputSchema: AgentToolValidation.objectSchema({ name: STRING }, ["name"]),
        validateFields: (input) => {
          const name = input["name"];

          if (!AgentToolValidation.nonEmptyString(name)) {
            return "name must be a non-empty string";
          }

          if (name.length > MAX_SKILL_TOOL_NAME_LENGTH) {
            return `name must be at most ${MAX_SKILL_TOOL_NAME_LENGTH} characters`;
          }

          return null;
        },
      }),
      AgentToolValidation.defineReadTool({
        name: "read_skill_resource",
        description:
          "Read one read-only virtual resource referenced by a previously loaded project skill. `path` is a logical skill-relative identifier (for example 'reference/colors.md'), never a filesystem path. Executable/script resources do not exist.",
        inputSchema: AgentToolValidation.objectSchema({ skill: STRING, path: STRING }, ["skill", "path"]),
        validateFields: (input) => {
          const skill = input["skill"];

          if (!AgentToolValidation.nonEmptyString(skill) || skill.length > MAX_SKILL_TOOL_NAME_LENGTH) {
            return `skill must be a non-empty string of at most ${MAX_SKILL_TOOL_NAME_LENGTH} characters`;
          }

          const path = input["path"];

          if (!AgentToolValidation.nonEmptyString(path) || path.length > MAX_SKILL_RESOURCE_TOOL_PATH_LENGTH) {
            return `path must be a non-empty string of at most ${MAX_SKILL_RESOURCE_TOOL_PATH_LENGTH} characters`;
          }

          return null;
        },
      }),
    ];
  }
}
