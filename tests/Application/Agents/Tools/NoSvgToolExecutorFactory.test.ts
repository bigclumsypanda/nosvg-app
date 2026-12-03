import { describe, expect, it } from "vitest";

import { NoSvgDocumentToolRegistry } from "@/Application/Agents/Tools/NoSvgDocumentToolRegistry";
import { NoSvgToolExecutorFactory } from "@/Application/Agents/Tools/NoSvgToolExecutorFactory";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";

const CONTEXT_KEY = "document:d1/chat:c1";

function harness(currentRevision: number)
{
  const captured: Record<string, unknown>[] = [];

  const handler: NoSvgToolHandler = (input) => {
    captured.push(input);

    return Promise.resolve({
      ok: true as const,
      summary: "created",
      previousRevision: currentRevision,
      revision: currentRevision + 1,
    });
  };

  const definitions = NoSvgDocumentToolRegistry.createDocumentTools({ create_layer: handler });

  const executor = NoSvgToolExecutorFactory.create(definitions, {
    contextKey: CONTEXT_KEY,
    isCurrent: () => true,
    getStepNumber: () => 1,
    currentRevision: () => currentRevision,
    emit: () => {},
    createBase: () => ({ agentId: "agent", mode: "svg-editor", contextKey: CONTEXT_KEY, turnId: "turn" }),
  });

  return { executor, captured };
}

describe("NoSvgToolExecutorFactory mutation identity", () => {
  it("fills a missing operationId and baseRevision", async () => {
    const { executor, captured } = harness(7);
    const outcome = await executor.execute("create_layer", { name: "Sun" }, "call-1");

    expect(outcome.ok).toBe(true);
    expect(captured[0]!["baseRevision"]).toBe(7);
    expect(captured[0]!["operationId"]).toMatch(/^op-[0-9a-f]{8}$/);
  });

  it("respects an explicitly supplied operationId and baseRevision", async () => {
    const { executor, captured } = harness(7);

    await executor.execute("create_layer", { name: "Sun", operationId: "explicit", baseRevision: 3 }, "call-2");

    expect(captured[0]!["operationId"]).toBe("explicit");
    expect(captured[0]!["baseRevision"]).toBe(3);
  });

  it("derives the same operationId for identical retries", async () => {
    const first = harness(7);
    const second = harness(7);

    await first.executor.execute("create_layer", { name: "Sun" }, "call-a");
    await second.executor.execute("create_layer", { name: "Sun" }, "call-b");

    expect(first.captured[0]!["operationId"]).toBe(second.captured[0]!["operationId"]);
  });
});

describe("NoSvgToolExecutorFactory embedded images", () => {
  const png = `data:image/png;base64,${"iVBORw0KGgo".repeat(40)}`;

  function imageHarness()
  {
    const captured: Record<string, unknown>[] = [];

    const handler: NoSvgToolHandler = (input) => {
      captured.push(input);

      return Promise.resolve({ ok: true as const, summary: "read", data: { svg: `<image href="${png}"/>` } });
    };

    const definitions = NoSvgDocumentToolRegistry.createDocumentTools({ create_layer: handler });

    const executor = NoSvgToolExecutorFactory.create(definitions, {
      contextKey: CONTEXT_KEY,
      isCurrent: () => true,
      getStepNumber: () => 1,
      currentRevision: () => 1,
      emit: () => {},
      createBase: () => ({ agentId: "agent", mode: "svg-editor", contextKey: CONTEXT_KEY, turnId: "turn" }),
    });

    return { executor, captured };
  }

  it("shows the model tokens and hands handlers the real bitmap", async () => {
    const { executor, captured } = imageHarness();
    const first = await executor.execute("create_layer", { name: "Photo" }, "call-1");
    const shown = JSON.stringify(first);

    expect(shown).not.toContain("base64");
    const token = /nosvg:embedded\/[a-z0-9-]+/.exec(shown)?.[0];
    expect(token).toBeDefined();

    await executor.execute("create_layer", { name: "Photo", svg: `<g><image href="${token}"/></g>` }, "call-2");
    expect(String(captured[1]!["svg"])).toContain(png);
  });

  it("rejects an invented token before the handler runs", async () => {
    const { executor, captured } = imageHarness();
    const outcome = await executor.execute("create_layer", { name: "Photo", svg: '<image href="nosvg:embedded/abc-1"/>' }, "call-3");

    expect(outcome.ok).toBe(false);
    expect(captured).toHaveLength(0);
  });
});
