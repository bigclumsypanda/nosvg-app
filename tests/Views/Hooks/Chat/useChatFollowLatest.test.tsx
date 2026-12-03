import { AssistantRuntimeProvider, type ChatModelAdapter, useLocalRuntime } from "@assistant-ui/react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useChatFollowLatest } from "@/Views/Hooks/Chat/useChatFollowLatest";

const CHAT_MODEL: ChatModelAdapter = {
  async *run()
  {
    await Promise.resolve();
    yield { content: [], status: { type: "complete", reason: "stop" } };
  },
};

class ManualResizeObserver implements ResizeObserver
{
  static latest: ManualResizeObserver | null = null;
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback)
  {
    this.callback = callback;
    ManualResizeObserver.latest = this;
  }

  grow(): void
  {
    this.callback([], this);
  }

  observe(): void
  {
    return;
  }

  unobserve(): void
  {
    return;
  }

  disconnect(): void
  {
    return;
  }
}

function Transcript()
{
  const { viewportRef, contentRef } = useChatFollowLatest();

  return (
    <div ref={viewportRef} data-testid="viewport">
      <div ref={contentRef} />
    </div>
  );
}

function Harness()
{
  const runtime = useLocalRuntime(CHAT_MODEL);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Transcript />
    </AssistantRuntimeProvider>
  );
}

function grow(viewport: HTMLElement, scrollHeight: number): void
{
  Object.defineProperty(viewport, "scrollHeight", { configurable: true, value: scrollHeight });
  ManualResizeObserver.latest?.grow();
}

describe("useChatFollowLatest", () => {
  const original = window.ResizeObserver;

  beforeEach(() => {
    window.ResizeObserver = ManualResizeObserver;
  });

  afterEach(() => {
    window.ResizeObserver = original;
  });

  it("follows content growth until the user scrolls up, then resumes at the bottom", () => {
    render(<Harness />);
    const viewport = screen.getByTestId("viewport");
    Object.defineProperty(viewport, "clientHeight", { configurable: true, value: 100 });

    grow(viewport, 500);
    expect(viewport.scrollTop).toBe(500);

    fireEvent.wheel(viewport, { deltaY: -120 });
    viewport.scrollTop = 200;
    grow(viewport, 800);
    expect(viewport.scrollTop).toBe(200);

    viewport.scrollTop = 700;
    fireEvent.scroll(viewport);
    grow(viewport, 900);
    expect(viewport.scrollTop).toBe(900);
  });
});
