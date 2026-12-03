// @vitest-environment jsdom
import { AssistantRuntimeProvider, useAui } from "@assistant-ui/react";
import { act, render, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it } from "vitest";

import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useScopedChatRuntime } from "@/Views/Hooks/Chat/useScopedChatRuntime";
import type { ScopedChatRuntimeOptions } from "@/Views/Models/Chat/AssistantUi/Interfaces/ScopedChatRuntimeOptions";

type ScopedChatRuntime = {
  readonly threads: {
    getState(): { readonly threadIds: readonly string[] };
    switchToNewThread(): void;
    switchToThread(threadId: string): void;
  };
  readonly thread: {
    getState(): {
      readonly isLoading: boolean;
      readonly messages: readonly {
        readonly role: string;
        readonly content: readonly { readonly type: string; readonly text?: string }[];
      }[];
    };
    append(message: { readonly role: "user"; readonly content: readonly { readonly type: "text"; readonly text: string }[] }): void;
  };
};

const SCOPE: ChatScope = { projectId: "project-1", packId: "pack-1" };

const OK_RESULT: NoSvgAgentRunResult = {
  outcome: "completed",
  finalText: "hello from pi",
  steps: [],
  committedOperationIds: [],
  eventsDelivered: 0,
};

function base(request: DocumentAgentTurnRequest, turnId: string): Omit<NoSvgAgentEvent, "type">
{
  return {
    agentId: "nosvg-svg-editor",
    mode: "svg-editor",
    contextKey: `project:project-1/pack:pack-1/frame:-/chat:${request.chatId}`,
    turnId,
  };
}

class FakeRunner implements DocumentAgentRunner
{
  readonly kind = "pi" as const;
  readonly requests: DocumentAgentTurnRequest[] = [];

  contextKeyFor(chatId: string): string
  {
    return `project:project-1/pack:pack-1/frame:-/chat:${chatId}`;
  }

  switchContext(): void
  {
    return;
  }

  abort(): void
  {
    return;
  }

  runTurn(request: DocumentAgentTurnRequest): Promise<{ runId: string; result: NoSvgAgentRunResult }>
  {
    this.requests.push(request);
    request.onEvent({ ...base(request, "turn-1"), type: "generation-started", profileId: "p1", modelId: "m1", stepLimit: 8 });
    request.onEvent({ ...base(request, "turn-1"), type: "text-delta", stepNumber: 1, delta: "hello from pi" });

    request.onEvent({
      ...base(request, "turn-1"),
      type: "generation-completed",
      outcome: "completed",
      finalText: "hello from pi",
      steps: 1,
      toolCalls: 0,
    });

    return Promise.resolve({ runId: "turn-1", result: { ...OK_RESULT } });
  }
}

function ModelContextRegistration()
{
  const aui = useAui();

  useEffect(() =>
    aui.modelContext.register({
      getModelContext: () => ({ config: { modelName: "profile-1:model-1", reasoningEffort: "low" } }),
    }), [aui]);

  return null;
}

function Harness({ options, capture }: { readonly options: ScopedChatRuntimeOptions; readonly capture: (runtime: ScopedChatRuntime) => void })
{
  const runtime = useScopedChatRuntime(options);
  capture(runtime);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ModelContextRegistration />
      <div data-testid="chat-host" />
    </AssistantRuntimeProvider>
  );
}

async function fixture()
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();
  const store = new ScopedChatStore(persistence.chat);

  return { store, runner: new FakeRunner() };
}

function options(store: ScopedChatStore, runner: DocumentAgentRunner): ScopedChatRuntimeOptions
{
  return {
    store,
    scope: SCOPE,
    packName: "Pack 1",
    defaultTitlePrefix: "Chat",
    runner,
  };
}

describe("useScopedChatRuntime", () => {
  it("persists exactly one chat when the first message initializes an empty scope", async () => {
    const { store, runner } = await fixture();
    const captured: { runtime: ScopedChatRuntime | null } = { runtime: null };

    render(
      <Harness
        options={options(store, runner)}
        capture={(value) => {
          captured.runtime = value;
        }}
      />,
    );

    await waitFor(() => expect(captured.runtime).not.toBeNull());
    expect(await store.listSessions(SCOPE)).toHaveLength(0);

    act(() => {
      captured.runtime?.thread.append({ role: "user", content: [{ type: "text", text: "first message" }] });
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(2));

    const sessions = await store.listSessions(SCOPE);

    expect(sessions).toHaveLength(1);
    expect(runner.requests).toHaveLength(1);
    expect(runner.requests[0]?.chatId).toBe(sessions[0]?.id);
  });

  it("starts New chat empty after a chat created in this session instead of cloning it", async () => {
    const { store, runner } = await fixture();
    const captured: { runtime: ScopedChatRuntime | null } = { runtime: null };

    render(
      <Harness
        options={options(store, runner)}
        capture={(value) => {
          captured.runtime = value;
        }}
      />,
    );

    await waitFor(() => expect(captured.runtime).not.toBeNull());

    act(() => {
      captured.runtime?.thread.append({ role: "user", content: [{ type: "text", text: "first message" }] });
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(2));
    await waitFor(async () => expect(await store.listSessions(SCOPE)).toHaveLength(1));

    act(() => {
      captured.runtime?.threads.switchToNewThread();
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(captured.runtime?.thread.getState().messages).toHaveLength(0);
    expect(await store.listSessions(SCOPE)).toHaveLength(1);
  });

  it("streams a Pi turn through assistant-ui and persists it in scope", async () => {
    const { store, runner } = await fixture();
    const chat = await store.createChat(SCOPE, { defaultTitlePrefix: "Chat" });
    const captured: { runtime: ScopedChatRuntime | null } = { runtime: null };

    render(
      <Harness
        options={options(store, runner)}
        capture={(value) => {
          captured.runtime = value;
        }}
      />,
    );

    await waitFor(() => expect(captured.runtime?.threads.getState().threadIds).toContain(chat.id));

    act(() => {
      captured.runtime?.threads.switchToThread(chat.id);
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().isLoading).toBe(false));

    act(() => {
      captured.runtime?.thread.append({ role: "user", content: [{ type: "text", text: "hi" }] });
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(2));

    expect(captured.runtime?.thread.getState().messages[1]?.content[0]).toMatchObject({ type: "text", text: "hello from pi" });

    await waitFor(async () => expect(await store.listMessages(chat.id)).toHaveLength(2));

    const persisted = await store.listMessages(chat.id);

    expect(persisted.map((message) => message.role)).toEqual(["user", "assistant"]);
    expect(runner.requests[0]?.prompt).toBe("hi");

    const assistant = persisted[1];

    if (assistant?.role !== "assistant") {
      throw new Error("expected an assistant message");
    }

    expect(assistant.documentId).toBe("pack-1");
  });

  it("keeps per-thread history isolated when switching threads", async () => {
    const { store, runner } = await fixture();
    const first = await store.createChat(SCOPE, { defaultTitlePrefix: "Chat" });
    const second = await store.createChat(SCOPE, { defaultTitlePrefix: "Chat" });
    const captured: { runtime: ScopedChatRuntime | null } = { runtime: null };

    render(
      <Harness
        options={options(store, runner)}
        capture={(value) => {
          captured.runtime = value;
        }}
      />,
    );

    await waitFor(() => expect(captured.runtime?.threads.getState().threadIds).toContain(first.id));

    act(() => {
      captured.runtime?.threads.switchToThread(first.id);
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().isLoading).toBe(false));

    act(() => {
      captured.runtime?.thread.append({ role: "user", content: [{ type: "text", text: "in first" }] });
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(2));

    act(() => {
      captured.runtime?.threads.switchToThread(second.id);
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(0));

    act(() => {
      captured.runtime?.threads.switchToThread(first.id);
    });

    await waitFor(() => expect(captured.runtime?.thread.getState().messages).toHaveLength(2));
  });

  it("lists the chats of every pack of the project", async () => {
    const { store, runner } = await fixture();
    await store.createChat({ projectId: "project-1", packId: "pack-2" }, { defaultTitlePrefix: "Chat" });
    const captured: { runtime: ScopedChatRuntime | null } = { runtime: null };

    render(
      <Harness
        options={options(store, runner)}
        capture={(value) => {
          captured.runtime = value;
        }}
      />,
    );

    await waitFor(() => expect(captured.runtime?.threads.getState().threadIds).toHaveLength(1));
  });
});
