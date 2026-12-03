import { describe, expect, it } from "vitest";

import { PACK_SCOPE_INSTRUCTIONS, PROJECT_REFERENCE_INSTRUCTIONS } from "@/Application/Agents/Config/AgentInstructions";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { SvgEditorAgentConfig } from "@/Application/Agents/Interfaces/SvgEditorAgentConfig";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { PiPromptBuilder } from "@/Views/Models/Chat/Runtime/PiPromptBuilder";

const CONFIG: SvgEditorAgentConfig = {
  mode: "svg-editor",
  agentId: "nosvg-svg-editor",
  instructions: "BASE INSTRUCTIONS",
  toolNames: [],
  stepLimit: 50,
};

function projectResources(overrides: Partial<AgentProjectResources> = {}): AgentProjectResources
{
  return {
    instructions: "PROJECT GUIDANCE",
    skills: [{ name: "icon-design", description: "Designs icons." }],
    loadSkill: () => Promise.resolve(null),
    readSkillResource: () => Promise.resolve(null),
    references: null,
    ...overrides,
  };
}

function userMessage(text: string): ChatMessage
{
  return { id: `u-${text}`, role: "user", text, attachments: [], createdAt: "2026-01-01T00:00:00.000Z" };
}

describe("PiPromptBuilder", () => {
  it("adds the reference guidance only when the chat advertises references", () => {
    const references = { isEnabled: () => true, list: () => ({ total: 0, offset: 0, items: [], nextOffset: null }), load: () => null };

    expect(PiPromptBuilder.systemPrompt(CONFIG, projectResources({ references }), { scoped: true, advertiseReferences: true })).toContain(PROJECT_REFERENCE_INSTRUCTIONS);
    expect(PiPromptBuilder.systemPrompt(CONFIG, projectResources({ references }), { scoped: true, advertiseReferences: false })).not.toContain("# References");
    expect(PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: true, advertiseReferences: true })).not.toContain("# References");
  });

  it("assembles instructions, pack rules, project instructions and the skill catalog in order", () => {
    const prompt = PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: true });

    expect(prompt).toContain("BASE INSTRUCTIONS");
    expect(prompt).toContain(PACK_SCOPE_INSTRUCTIONS);
    expect(prompt).toContain("# Project instructions\nPROJECT GUIDANCE");
    expect(prompt).toContain("- icon-design: Designs icons.");
    expect(prompt.indexOf("BASE INSTRUCTIONS")).toBeLessThan(prompt.indexOf(PACK_SCOPE_INSTRUCTIONS));
    expect(prompt.indexOf(PACK_SCOPE_INSTRUCTIONS)).toBeLessThan(prompt.indexOf("# Project instructions"));
    expect(prompt.indexOf("# Project instructions")).toBeLessThan(prompt.indexOf("# Skills"));
  });

  it("ends the prompt and the MCP project context with the guidance of switched-on experiments", () => {
    const options = { advertiseReferences: false, experimentInstructions: ["# Probe guidance"] };

    expect(PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: true, ...options }).endsWith("# Probe guidance")).toBe(true);
    expect(PiPromptBuilder.projectSections(null, options)).toEqual(["# Probe guidance"]);
  });

  it("omits empty sections for standalone documents", () => {
    const prompt = PiPromptBuilder.systemPrompt(CONFIG, null, { scoped: false });

    expect(prompt).toBe("BASE INSTRUCTIONS");
  });

  it("is identical across turns so the provider prompt cache prefix stays valid", () => {
    const first = PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: true });
    const second = PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: true });

    expect(second).toBe(first);
    expect(first).not.toMatch(/revision|selection/i);
  });

  it("does not inject skill bodies into the system prompt", () => {
    const prompt = PiPromptBuilder.systemPrompt(CONFIG, projectResources(), { scoped: false });

    expect(prompt).not.toContain("SECRET BODY");
  });

  it("replays non-empty transcript messages with human-readable mentions", () => {
    const history = PiPromptBuilder.history([userMessage("make it blue"), userMessage("   "), userMessage("use :layer[Hero / Door]{name=frame-a::door}")]);

    expect(history).toEqual([
      { role: "user", text: "make it blue" },
      { role: "user", text: "use @Hero / Door" },
    ]);
  });

  it("keeps tool-only and stopped assistant turns visible through their turn record", () => {
    const stopped: ChatMessage = {
      id: "a-1",
      role: "assistant",
      text: "",
      reasoning: "",
      blocks: [],
      status: "cancelled",
      truncated: false,
      runId: null,
      documentId: "pack-1",
      chatId: "chat-1",
      profileId: null,
      modelId: null,
      tools: [{
        toolCallId: "c-1",
        toolName: "create_layer",
        kind: "mutation",
        status: "succeeded",
        summary: "Added smoke",
        detail: null,
        revision: 3,
        operationId: "op-1",
        durationMs: 5,
        affectedIds: ["smoke"],
      }],
      error: null,
      committedOperationIds: ["op-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const history = PiPromptBuilder.history([userMessage("add smoke"), stopped, userMessage("why did you stop?")]);

    expect(history).toHaveLength(3);
    const record = history[1];

    expect(record?.role).toBe("assistant");
    expect(record?.role === "assistant" ? record.text : "").toContain("Changed: Added smoke");
    expect(record?.role === "assistant" ? record.text : "").toContain("The user stopped this turn");
    expect(PiPromptBuilder.history([userMessage("add smoke"), stopped])).toEqual(history.slice(0, 2));
  });
});

function user(id: string, text: string): ChatMessage
{
  return { id, role: "user", text, attachments: [], createdAt: "2026-01-01T00:00:00.000Z" };
}

function assistant(id: string, text: string, changed: string | null): ChatAssistantMessage
{
  const tools = changed === null ? [] : [{
    toolCallId: `${id}-call`,
    toolName: "create_layer",
    kind: "mutation" as const,
    status: "succeeded" as const,
    summary: changed,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: 1,
    affectedIds: [],
  }];

  return {
    id,
    role: "assistant",
    text,
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "pack-1",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools,
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

it("replays a turn kept whole as the model saw it instead of its words and record", () => {
  const replay = {
    messages: [
      { role: "user", content: [{ type: "text", text: "<turn-context>…</turn-context>\n\nWrite a verse" }], timestamp: 1 },
      { role: "assistant", content: [{ type: "toolCall", id: "c1", name: "read_layers", arguments: {} }], stopReason: "toolUse", timestamp: 2 },
      { role: "toolResult", toolCallId: "c1", toolName: "read_layers", content: [{ type: "text", text: "layers…" }], isError: false, timestamp: 3 },
      { role: "assistant", content: [{ type: "text", text: "Cabin drawn." }], stopReason: "stop", timestamp: 4 },
    ],
  };

  const thread: ChatMessage[] = [user("u1", "Draw a cabin"), { ...assistant("a1", "Cabin drawn.", "Added cabin"), replay }];

  expect(PiPromptBuilder.history(thread, new Set(["a1"]))).toEqual([{ role: "turn", replay }]);
  expect(PiPromptBuilder.history(thread).map((entry) => entry.role)).toEqual(["user", "assistant"]);
});

function turn(id: string, messages: Record<string, unknown>[], extra: Partial<AgentTurnReplay> = {}): ChatAssistantMessage
{
  return { ...assistant(id, "Done.", null), replay: { messages, ...extra } };
}

const ASK = { role: "user", content: [{ type: "text", text: "Go on" }], timestamp: 1 };
const REASONED = { role: "assistant", content: [{ type: "thinking", thinking: "", thinkingSignature: "sig" }, { type: "text", text: "Done." }], stopReason: "stop", timestamp: 2 };
const SKILLS_ON = { role: "system", content: "", sections: { skills: "# Skills\n- icon-design" }, timestamp: 0 };

it("hands the planner the opening message a turn kept and every system update since, and sends a worded turn's update before it", () => {
  const leading = { role: "system", content: "", sections: { "nosvg-instructions": "Be brief" }, timestamp: 0 };
  const thread: ChatMessage[] = [user("u1", "Start"), turn("a1", [ASK, REASONED], { leading }), user("u2", "More"), turn("a2", [SKILLS_ON, ASK, REASONED])];

  expect(PiPromptBuilder.conversationSystem(thread)).toEqual({ leading, updates: [SKILLS_ON] });
  expect(PiPromptBuilder.history(thread, new Set(["a1"])).map((entry) => entry.role)).toEqual(["turn", "system", "user", "assistant"]);
});

it("leaves out the reasoning of kept turns signed while fewer earlier turns went as words, from the oldest end", () => {
  const thread: ChatMessage[] = [
    user("u1", "One"),
    turn("a1", [ASK, REASONED], { droppedTurns: 0 }),
    user("u2", "Two"),
    turn("a2", [ASK, REASONED], { droppedTurns: 0 }),
    user("u3", "Three"),
    turn("a3", [ASK, REASONED], { droppedTurns: 1 }),
  ];

  const history = PiPromptBuilder.history(thread, new Set(["a2", "a3"]));
  const reasoning = history.map((entry) => entry.role === "turn" ? JSON.stringify(entry.replay.messages).includes("thinking") : null);

  expect(reasoning).toEqual([null, null, false, true]);
});
