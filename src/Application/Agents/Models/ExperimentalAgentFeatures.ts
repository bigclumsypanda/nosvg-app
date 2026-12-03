import type { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";

import { EXPERIMENTAL_AGENT_CONTRIBUTIONS } from "../Config/ExperimentalAgentContributions";
import type { ExperimentalAgentContribution } from "../Interfaces/ExperimentalAgentContribution";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { ExperimentalToolSetContext } from "../Types/ExperimentalToolSetContext";

export class ExperimentalAgentFeatures
{
  private readonly gate: ExperimentalFeatureGate;
  private readonly contributions: Readonly<Record<ExperimentalFeatureId, ExperimentalAgentContribution>>;

  constructor(gate: ExperimentalFeatureGate, contributions = EXPERIMENTAL_AGENT_CONTRIBUTIONS)
  {
    this.gate = gate;
    this.contributions = contributions;
  }

  tools(context: ExperimentalToolSetContext): readonly NoSvgBoundTool[]
  {
    return this.enabled().flatMap(([id, contribution]) => contribution.createTools(context).map((tool) => this.guarded(id, tool)));
  }

  instructions(): readonly string[]
  {
    return this.enabled().flatMap(([, contribution]) => contribution.instructions === null ? [] : [contribution.instructions]);
  }

  hiddenToolNames(): ReadonlySet<string>
  {
    const hidden = this.entries()
      .filter(([id]) => !this.gate.isEnabled(id))
      .flatMap(([, contribution]) => contribution.toolNames);

    return new Set(hidden);
  }

  private enabled(): readonly (readonly [ExperimentalFeatureId, ExperimentalAgentContribution])[]
  {
    return this.entries().filter(([id]) => this.gate.isEnabled(id));
  }

  private entries(): readonly (readonly [ExperimentalFeatureId, ExperimentalAgentContribution])[]
  {
    return (Object.keys(this.contributions) as ExperimentalFeatureId[]).map((id) => [id, this.contributions[id]] as const);
  }

  private guarded(id: ExperimentalFeatureId, tool: NoSvgBoundTool): NoSvgBoundTool
  {
    return {
      ...tool,
      handle: async (input, context) => {
        if (!this.gate.isEnabled(id)) {
          return { ok: false, error: `${tool.name} belongs to a feature that is switched off; ask the user to switch it on on the Agent page` };
        }

        return tool.handle(input, context);
      },
    };
  }
}
