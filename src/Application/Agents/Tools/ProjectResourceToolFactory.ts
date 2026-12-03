import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";

import type { AgentProjectReferences } from "../Interfaces/AgentProjectReferences";
import type { AgentProjectResources } from "../Interfaces/AgentProjectResources";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgToolHandlerContext } from "../Interfaces/NoSvgToolHandlerContext";
import type { NoSvgToolInput } from "../Types/NoSvgToolInput";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import { ProjectReferenceToolDefinitions } from "./ProjectReferenceToolDefinitions";
import { ProjectReferenceToolHandlers } from "./ProjectReferenceToolHandlers";
import { ProjectSkillToolDefinitions } from "./ProjectSkillToolDefinitions";

export class ProjectResourceToolFactory
{
  static create(resources: AgentProjectResources | null, advertiseReferences = false, magnifier: PictureMagnifier | null = null): readonly NoSvgBoundTool[]
  {
    if (resources === null) {
      return [];
    }

    const references = advertiseReferences ? resources.references : null;

    return [
      ...ProjectResourceToolFactory.skillTools(resources),
      ...(references === null ? [] : ProjectResourceToolFactory.referenceTools(references, magnifier)),
    ];
  }

  private static skillTools(resources: AgentProjectResources): readonly NoSvgBoundTool[]
  {
    if (resources.skills.length === 0) {
      return [];
    }

    return ProjectSkillToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: (input, context) => ProjectResourceToolFactory.handleSkill(definition.name, resources, input, context),
    }));
  }

  private static referenceTools(references: AgentProjectReferences, magnifier: PictureMagnifier | null): readonly NoSvgBoundTool[]
  {
    return ProjectReferenceToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: (input, context) => {
        if (!context.isCurrent()) {
          return Promise.resolve({ ok: false as const, error: "agent context changed; result discarded" });
        }

        if (definition.name === "list_references") {
          return ProjectReferenceToolHandlers.list(references, input);
        }

        return ProjectReferenceToolHandlers.get(references, input, magnifier);
      },
    }));
  }

  private static handleSkill(name: string, resources: AgentProjectResources, input: NoSvgToolInput, context: NoSvgToolHandlerContext): Promise<NoSvgToolOutcome>
  {
    if (!context.isCurrent()) {
      return Promise.resolve({ ok: false as const, error: "agent context changed; result discarded" });
    }

    if (name === "load_skill") {
      return ProjectResourceToolFactory.loadSkill(resources, input);
    }

    return ProjectResourceToolFactory.readSkillResource(resources, input);
  }

  private static async loadSkill(resources: AgentProjectResources, input: NoSvgToolInput): Promise<NoSvgToolOutcome>
  {
    const name = String(input["name"]);
    const skill = await resources.loadSkill(name);

    if (skill === null) {
      return { ok: false as const, error: `skill '${name}' is unknown or disabled` };
    }

    return {
      ok: true as const,
      summary: `Loaded skill '${skill.name}'`,
      data: {
        name: skill.name,
        description: skill.description,
        body: skill.body,
        resources: skill.resources,
      },
    };
  }

  private static async readSkillResource(resources: AgentProjectResources, input: NoSvgToolInput): Promise<NoSvgToolOutcome>
  {
    const skill = String(input["skill"]);
    const path = String(input["path"]);
    const resource = await resources.readSkillResource(skill, path);

    if (resource === null) {
      return { ok: false as const, error: `resource '${path}' is not available in skill '${skill}'` };
    }

    return {
      ok: true as const,
      summary: `Read resource '${resource.path}' from skill '${skill}'`,
      data: {
        skill,
        path: resource.path,
        contentType: resource.contentType,
        content: resource.content,
      },
    };
  }
}
