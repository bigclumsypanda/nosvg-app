import { DEFAULT_EDITOR_STEP_LIMIT, MAX_EDITOR_STEP_LIMIT, SVG_EDITOR_AGENT_ID, SVG_EDITOR_INSTRUCTIONS } from "../Config/AgentDefaults";
import { SVG_EDITOR_TOOL_NAMES } from "../Config/AgentToolNames";
import type { CreateSvgEditorConfigOptions } from "../Interfaces/CreateSvgEditorConfigOptions";
import type { SvgEditorAgentConfig } from "../Interfaces/SvgEditorAgentConfig";
import { AgentToolAllowlist } from "../Tools/AgentToolAllowlist";

export class AgentConfigFactory
{
  static createSvgEditor(options: CreateSvgEditorConfigOptions = {}): SvgEditorAgentConfig
  {
    const toolNames = options.toolNames ?? SVG_EDITOR_TOOL_NAMES;
    AgentToolAllowlist.assertNoForbidden(toolNames);
    const unknown = toolNames.filter((name) => !SVG_EDITOR_TOOL_NAMES.includes(name));

    if (unknown.length > 0) {
      throw new Error(`unknown SVG editor tool(s): ${unknown.join(", ")}`);
    }

    return {
      mode: "svg-editor",
      agentId: options.agentId ?? SVG_EDITOR_AGENT_ID,
      instructions: SVG_EDITOR_INSTRUCTIONS,
      toolNames: [...toolNames],
      stepLimit: AgentConfigFactory.clampStepLimit(options.stepLimit, DEFAULT_EDITOR_STEP_LIMIT),
    };
  }

  private static clampStepLimit(requested: number | undefined, fallback: number): number
  {
    if (requested === undefined) {
      return fallback;
    }

    if (!Number.isSafeInteger(requested)) {
      return fallback;
    }

    return Math.min(MAX_EDITOR_STEP_LIMIT, Math.max(1, requested));
  }
}
