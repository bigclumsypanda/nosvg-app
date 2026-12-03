import type { ExperimentalAgentContribution } from "@/Application/Agents/Interfaces/ExperimentalAgentContribution";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { ExperimentalFeaturesPreference } from "@/Application/Preferences/Interfaces/ExperimentalFeaturesPreference";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";

export const PROBE_TOOL: NoSvgBoundTool = {
  name: "trace_probe",
  kind: "read",
  description: "Experimental probe.",
  inputSchema: { type: "object", properties: {} },
  validate: () => ({ ok: true, value: {} }),
  handle: () => Promise.resolve({ ok: true, summary: "traced" }),
};

const PROBE: ExperimentalAgentContribution = { toolNames: [PROBE_TOOL.name], instructions: "# Probe guidance", createTools: () => [PROBE_TOOL] };

export function experimentalProbeFeatures(): { readonly experiments: ExperimentalAgentFeatures; readonly toggle: (enabled: boolean) => void }
{
  let switches: ExperimentalFeaturesPreference = {};
  const experiments = new ExperimentalAgentFeatures(new ExperimentalFeatureGate(() => switches), { assistedVectorization: PROBE });

  return {
    experiments,
    toggle: (enabled) => {
      switches = { assistedVectorization: enabled };
    },
  };
}
