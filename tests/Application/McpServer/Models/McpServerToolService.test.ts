import { describe, expect, it } from "vitest";

import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";
import type { McpServerCallResult } from "@/Application/McpServer/Interfaces/McpServerCallResult";
import { McpServerToolService } from "@/Application/McpServer/Models/McpServerToolService";

describe("McpServerToolService", () => {
  it("stops NoSVG's own calls of a project another one replaced, running or waiting, and serves the new project at once", async () => {
    let project = "A";
    const saved: string[] = [];
    const started: string[] = [];

    const save = (owner: string): NoSvgBoundTool => ({
      ...AgentToolValidation.defineTool({
        name: "save_image_from_url",
        description: "save",
        inputSchema: AgentToolValidation.objectSchema({ url: { type: "string" } }, ["url"]),
        validateFields: () => null,
      }),
      handle: (input, context) =>
        new Promise((resolve, reject) => {
          started.push(String(input["url"]));
          context.signal?.addEventListener("abort", () => reject(new Error("stopped")), { once: true });

          if (String(input["url"]).endsWith("fast")) {
            saved.push(owner);
            resolve({ ok: true, summary: "saved" });
          }
        }),
    });

    const service = new McpServerToolService({
      resolveToolSet: () => {
        const owner = project;

        return Promise.resolve({ tools: [save(owner)], contextKey: owner, isCurrent: () => project === owner });
      },
      onEvent: () => undefined,
    });

    const call = (requestId: string, url: string): Promise<unknown> => service.handle({ kind: "callTool", requestId, name: "save_image_from_url", arguments: { url } });
    const first = call("1", "https://cdn.example.com/slow");
    const second = call("2", "https://cdn.example.com/fast");

    await expect.poll(() => started).toEqual(["https://cdn.example.com/slow"]);

    project = "B";
    service.cancelAllCalls();

    const replies = await Promise.all([first, second]) as { readonly value: McpServerCallResult }[];

    expect(replies.map((reply) => reply.value.isError)).toEqual([true, true]);
    expect(saved).toEqual([]);

    const fresh = await call("3", "https://cdn.example.com/fast") as { readonly value: McpServerCallResult };

    expect(fresh.value.isError).toBe(false);
    expect(saved).toEqual(["B"]);
  });

  it("keeps a waiting call bound to the project it arrived in, even when the switch is noticed late", async () => {
    let project = "A";
    let release = (): void => undefined;
    const saved: string[] = [];

    const service = new McpServerToolService({
      resolveToolSet: () => {
        const owner = project;

        const tool: NoSvgBoundTool = {
          ...AgentToolValidation.defineTool({
            name: "save_image_from_url",
            description: "save",
            inputSchema: AgentToolValidation.objectSchema({ url: { type: "string" } }, ["url"]),
            validateFields: () => null,
          }),
          handle: (input) =>
            new Promise((resolve) => {
              const finish = (): void => {
                saved.push(`${owner}:${String(input["url"])}`);
                resolve({ ok: true, summary: "saved" });
              };

              if (String(input["url"]) === "slow") {
                release = finish;
              } else {
                finish();
              }
            }),
        };

        return Promise.resolve({ tools: [tool], contextKey: owner, isCurrent: () => project === owner });
      },
      onEvent: () => undefined,
    });

    const first = service.handle({ kind: "callTool", requestId: "1", name: "save_image_from_url", arguments: { url: "slow" } });
    const second = service.handle({ kind: "callTool", requestId: "2", name: "save_image_from_url", arguments: { url: "queued" } });

    await expect.poll(() => typeof release === "function" && saved.length === 0).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));

    project = "B";
    release();

    const [, waited] = await Promise.all([first, second]) as { readonly value: McpServerCallResult }[];

    expect(waited?.value.isError).toBe(true);
    expect(saved).toEqual(["A:slow"]);
  });
});
