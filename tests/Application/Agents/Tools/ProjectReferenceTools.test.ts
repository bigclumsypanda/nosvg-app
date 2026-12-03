import { describe, expect, it } from "vitest";

import type { AgentProjectReferences } from "@/Application/Agents/Interfaces/AgentProjectReferences";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import { PiToolAdapter } from "@/Application/Agents/Pi/Models/PiToolAdapter";
import { NoSvgToolExecutorFactory } from "@/Application/Agents/Tools/NoSvgToolExecutorFactory";
import { ProjectResourceToolFactory } from "@/Application/Agents/Tools/ProjectResourceToolFactory";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";

import { MemoryProjectAccessor } from "@test/Fakes/MemoryProjectAccessor";
import { pngImage } from "@test/Fakes/ReferenceImageFixtures";

function library(): { readonly service: ProjectReferenceLibraryService; readonly references: AgentProjectReferences }
{
  let id = 0;
  const service = new ProjectReferenceLibraryService(new MemoryProjectAccessor(), { now: () => "2026-09-17T00:00:00.000Z", newId: () => `ref-${++id}` });
  service.setEnabled(true);
  service.create({ name: "Cat style", description: "Warm cartoon cat", image: pngImage() });
  service.create({ name: "Owl", description: "Brown owl", image: pngImage() });

  return {
    service,
    references: {
      isEnabled: () => service.isEnabled(),
      list: (request) => service.search(request),
      load: (name) => service.findByName(name),
    },
  };
}

function resources(references: AgentProjectReferences | null, skills = false): AgentProjectResources
{
  return {
    instructions: "",
    skills: skills ? [{ name: "icon-design", description: "Designs icons." }] : [],
    loadSkill: () => Promise.resolve(null),
    readSkillResource: () => Promise.resolve(null),
    references,
  };
}

function executorFor(value: AgentProjectResources, advertise: boolean, events: NoSvgAgentEvent[] = [])
{
  return NoSvgToolExecutorFactory.create(ProjectResourceToolFactory.create(value, advertise), {
    contextKey: "ctx",
    isCurrent: () => true,
    getStepNumber: () => 1,
    emit: (event) => events.push(event),
    createBase: () => ({ agentId: "nosvg-svg-editor", mode: "svg-editor", contextKey: "ctx", turnId: "turn" }),
  });
}

describe("project reference tools", () => {
  it("registers reference tools only when the chat advertises references", () => {
    const { references } = library();

    expect(ProjectResourceToolFactory.create(resources(references), false)).toHaveLength(0);
    expect(ProjectResourceToolFactory.create(resources(null), true)).toHaveLength(0);
    expect(ProjectResourceToolFactory.create(resources(references), true).map((tool) => tool.name)).toEqual(["list_references", "get_reference"]);
    expect(ProjectResourceToolFactory.create(resources(references, true), true).map((tool) => tool.name)).toEqual(["load_skill", "read_skill_resource", "list_references", "get_reference"]);
  });

  it("lists names and descriptions without pixels, with search and paging", async () => {
    const executor = executorFor(resources(library().references), true);
    const all = await executor.execute("list_references", {}, "call-1");

    expect(all).toMatchObject({
      ok: true,
      data: { total: 2, nextOffset: null, references: [{ name: "Cat style", description: "Warm cartoon cat" }, { name: "Owl" }] },
    });

    expect(JSON.stringify(all)).not.toContain("dataBase64");

    const filtered = await executor.execute("list_references", { query: "owl", limit: 1 }, "call-2");
    expect(filtered).toMatchObject({ ok: true, data: { total: 1, references: [{ name: "Owl" }] } });
  });

  it("returns the image of one reference as an image block for the model", async () => {
    const executor = executorFor(resources(library().references), true);
    const outcome = await executor.execute("get_reference", { name: "cat style" }, "call-1");

    expect(outcome).toMatchObject({ ok: true, data: { name: "Cat style", image: { mediaType: "image/png" } } });

    const tool = PiToolAdapter.toAgentTools(ProjectResourceToolFactory.create(resources(library().references), true), executor).find((candidate) => candidate.name === "get_reference");
    const result = await tool?.execute("call-2", { name: "Owl" });

    expect(result?.content.map((part) => part.type)).toEqual(["text", "image"]);
    expect(JSON.stringify(result?.content[0])).not.toContain("dataBase64");
  });

  it("answers unknown names and a disabled library without failing the chat", async () => {
    const { service, references } = library();
    const executor = executorFor(resources(references), true);

    const errorOf = async (name: string, input: Record<string, unknown>, callId: string): Promise<string> => {
      const outcome = await executor.execute(name, input, callId);

      return outcome.ok ? "" : outcome.error;
    };

    expect(await errorOf("get_reference", { name: "Dog" }, "call-1")).toContain("list_references");

    service.setEnabled(false);

    expect(await errorOf("list_references", {}, "call-2")).toContain("turned off");
    expect(await errorOf("get_reference", { name: "Owl" }, "call-3")).toContain("turned off");
  });

  it("reports the viewed reference to the transcript as a pointer, never as bytes", async () => {
    const events: NoSvgAgentEvent[] = [];
    const executor = executorFor(resources(library().references), true, events);

    await executor.execute("get_reference", { name: "Cat style" }, "call-1");

    const result = events.find((event) => event.type === "tool-result");

    expect(result).toMatchObject({ referencePreview: { referenceId: "ref-1", name: "Cat style" } });
    expect(JSON.stringify(result)).not.toContain("dataBase64");
  });
});
