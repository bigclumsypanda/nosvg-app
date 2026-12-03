import { describe, expect, it } from "vitest";

import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import { VECTORIZATION_INSTRUCTIONS } from "@/Application/Agents/Vectorization/Config/VectorizationInstructions";
import { McpServerInstructionsBuilder } from "@/Application/McpServer/Models/McpServerInstructionsBuilder";
import type { ExperimentalFeaturesPreference } from "@/Application/Preferences/Interfaces/ExperimentalFeaturesPreference";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import { PiPromptBuilder } from "@/Views/Models/Chat/Runtime/PiPromptBuilder";

describe("assisted vectorization guidance", () => {
  it("reaches the chat prompt and MCP clients only while the experiment is on", () => {
    let switches: ExperimentalFeaturesPreference = {};
    const experiments = new ExperimentalAgentFeatures(new ExperimentalFeatureGate(() => switches));
    const chat = (): string => PiPromptBuilder.projectSections(null, { advertiseReferences: false, experimentInstructions: experiments.instructions() }).join("\n\n");

    expect(chat()).not.toContain("# Outline tracing");
    expect(McpServerInstructionsBuilder.build(experiments.instructions())).not.toContain("# Outline tracing");

    switches = { assistedVectorization: true };

    expect(chat()).toContain(VECTORIZATION_INSTRUCTIONS);
    expect(McpServerInstructionsBuilder.build(experiments.instructions())).toContain(VECTORIZATION_INSTRUCTIONS);
    expect(VECTORIZATION_INSTRUCTIONS).toMatch(/trace_outlines[\s\S]*import_trace[\s\S]*compare_with_source/);
    expect(VECTORIZATION_INSTRUCTIONS).toContain("Do not read traced layers whole");
  });
});
