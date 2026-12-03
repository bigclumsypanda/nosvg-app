import { describe, expect, it, vi } from "vitest";

import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgGenerationOutcome } from "@/Application/Agents/Types/NoSvgGenerationOutcome";

import { AgentCompletionNotifyingRunner } from "@/Views/Models/Chat/Runtime/AgentCompletionNotifyingRunner";
import type { AgentCompletion } from "@/Views/Models/Chat/Runtime/Interfaces/AgentCompletionAnnouncer";

function runResult(outcome: NoSvgGenerationOutcome, message?: string): NoSvgAgentRunResult
{
  return {
    outcome,
    finalText: "",
    steps: [],
    committedOperationIds: [],
    eventsDelivered: 0,
    ...(message === undefined ? {} : { message }),
  };
}

function turnRequest(): DocumentAgentTurnRequest
{
  return {
    chatId: "chat-1",
    prompt: "draw a house",
    profileId: "profile-1",
    modelId: "model-1",
    images: [],
    history: [],
    signal: new AbortController().signal,
    onEvent: () => undefined,
  };
}

interface StubRunnerState
{
  outcome: DocumentAgentTurnOutcome | null;
  failure: Error | null;
  contextKey: string | null;
  switchedTo: string | null;
  aborted: boolean;
}

function stubRunner(state: StubRunnerState): DocumentAgentRunner
{
  return {
    kind: "pi",
    contextKeyFor: () => state.contextKey,
    switchContext: (chatId) => {
      state.switchedTo = chatId;
    },
    abort: () => {
      state.aborted = true;
    },
    runTurn: () => {
      if (state.failure !== null) {
        return Promise.reject(state.failure);
      }

      if (state.outcome === null) {
        return Promise.reject(new Error("stub has neither outcome nor failure"));
      }

      return Promise.resolve(state.outcome);
    },
  };
}

function settled(outcome: NoSvgGenerationOutcome, message?: string): StubRunnerState
{
  return { outcome: { runId: "run-1", result: runResult(outcome, message) }, failure: null, contextKey: "key-1", switchedTo: null, aborted: false };
}

function recordingAnnouncer(failWith?: Error): { announced: AgentCompletion[]; announce(completion: AgentCompletion): Promise<void> }
{
  return {
    announced: [],
    announce(completion: AgentCompletion): Promise<void>
    {
      this.announced.push(completion);

      if (failWith !== undefined) {
        return Promise.reject(failWith);
      }

      return Promise.resolve();
    },
  };
}

describe("AgentCompletionNotifyingRunner", () => {
  it("announces finished runs and returns the inner outcome", async () => {
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("completed")), announcer });

    const outcome = await runner.runTurn(turnRequest());

    expect(outcome.result.outcome).toBe("completed");
    expect(announcer.announced).toEqual([{ kind: "finished" }]);
  });

  it("announces step-limit hits as finished runs", async () => {
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("step-limit")), announcer });

    await runner.runTurn(turnRequest());

    expect(announcer.announced).toEqual([{ kind: "finished" }]);
  });

  it("announces errored runs with the provider failure message", async () => {
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("error", "model unavailable")), announcer });

    const outcome = await runner.runTurn(turnRequest());

    expect(outcome.result.outcome).toBe("error");
    expect(announcer.announced).toEqual([{ kind: "error", message: "model unavailable" }]);
  });

  it("announces errored runs without a message when the result carries none", async () => {
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("error")), announcer });

    await runner.runTurn(turnRequest());

    expect(announcer.announced).toEqual([{ kind: "error" }]);
  });

  it("stays silent on cancelled runs", async () => {
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("cancelled")), announcer });

    const outcome = await runner.runTurn(turnRequest());

    expect(outcome.result.outcome).toBe("cancelled");
    expect(announcer.announced).toEqual([]);
  });

  it("announces an error and rethrows when the inner runner rejects", async () => {
    const failure = new Error("transport blew up");
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner({ outcome: null, failure, contextKey: null, switchedTo: null, aborted: false }), announcer });

    await expect(runner.runTurn(turnRequest())).rejects.toBe(failure);
    expect(announcer.announced).toEqual([{ kind: "error" }]);
  });

  it("still settles the turn when the announcer itself fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    try {
      const announcer = recordingAnnouncer(new Error("notify blew up"));
      const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(settled("completed")), announcer });

      const outcome = await runner.runTurn(turnRequest());

      expect(outcome.result.outcome).toBe("completed");
      expect(warn).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
    }
  });

  it("delegates identity, context and cancellation to the inner runner", () => {
    const state = settled("completed");
    const announcer = recordingAnnouncer();
    const runner = new AgentCompletionNotifyingRunner({ inner: stubRunner(state), announcer });

    expect(runner.kind).toBe("pi");
    expect(runner.contextKeyFor("chat-1")).toBe("key-1");

    runner.switchContext("chat-2");
    expect(state.switchedTo).toBe("chat-2");

    runner.abort();
    expect(state.aborted).toBe(true);
  });
});
