import type { ExperimentalFeatureId } from "@/Application/Preferences/Types/ExperimentalFeatureId";

import type { ExperimentalAgentContribution } from "../Interfaces/ExperimentalAgentContribution";
import { VECTORIZATION_INSTRUCTIONS } from "../Vectorization/Config/VectorizationInstructions";
import { VECTORIZATION_TOOL_NAMES } from "../Vectorization/Config/VectorizationToolConfig";
import { VectorizationToolFactory } from "../Vectorization/Tools/VectorizationToolFactory";

export const EXPERIMENTAL_AGENT_CONTRIBUTIONS: Readonly<Record<ExperimentalFeatureId, ExperimentalAgentContribution>> = {
  assistedVectorization: { toolNames: VECTORIZATION_TOOL_NAMES, instructions: VECTORIZATION_INSTRUCTIONS, createTools: (context) => VectorizationToolFactory.create(context) },
};

export const EXPERIMENTAL_AGENT_TOOL_NAMES: readonly string[] = Object.values(EXPERIMENTAL_AGENT_CONTRIBUTIONS).flatMap((contribution) => contribution.toolNames);

export const EXPERIMENTAL_AGENT_TOOL_SET: ReadonlySet<string> = new Set(EXPERIMENTAL_AGENT_TOOL_NAMES);
