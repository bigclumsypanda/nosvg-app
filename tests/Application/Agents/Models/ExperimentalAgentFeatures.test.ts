import { describe, expect, it } from "vitest";

import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { experimentalProbeFeatures } from "@test/Fakes/ExperimentalProbeFeatures";
import { makeEngine } from "@test/TransactionFixtures";

describe("ExperimentalAgentFeatures", () => {
  it("offers an experiment's tools and guidance only while it is on", () => {
    const { experiments, toggle } = experimentalProbeFeatures();
    const bridge = new MockNativeBridge();
    const names = (): readonly string[] => AgentToolSetFactory.standalone({ engine: makeEngine(), renderer: bridge, selection: () => [], resources: null }, experiments).map((tool) => tool.name);

    expect(names()).not.toContain("trace_probe");
    expect(experiments.instructions()).toEqual([]);
    expect(experiments.hiddenToolNames()).toEqual(new Set(["trace_probe"]));

    toggle(true);

    expect(names()).toContain("trace_probe");
    expect(experiments.instructions()).toEqual(["# Probe guidance"]);
    expect(experiments.hiddenToolNames().size).toBe(0);
  });

  it("refuses a tool bound before its experiment was switched off", async () => {
    const { experiments, toggle } = experimentalProbeFeatures();

    toggle(true);

    const [tool] = experiments.tools({ kind: "standalone", dependencies: { engine: makeEngine(), renderer: new MockNativeBridge(), selection: () => [], resources: null } });

    toggle(false);

    const outcome = await tool?.handle({}, { contextKey: "chat", isCurrent: () => true });

    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining("Agent page") as unknown });
  });
});
