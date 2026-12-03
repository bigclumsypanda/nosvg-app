import { useAuiEvent } from "@assistant-ui/react";
import { useCallback, useEffect, useRef } from "react";

import { CHAT_FOLLOW } from "@/Views/Models/Chat/Config/ChatFollowConfig";

import type { ChatFollowLatestRefs } from "./Interfaces/ChatFollowLatestRefs";

export function useChatFollowLatest(): ChatFollowLatestRefs
{
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const followingRef = useRef(true);

  const stickToBottom = useCallback((): void => {
    const viewport = viewportRef.current;

    if (viewport === null || !followingRef.current) {
      return;
    }

    viewport.scrollTop = viewport.scrollHeight;
  }, []);

  useAuiEvent("thread.runStart", () => {
    followingRef.current = true;
    requestAnimationFrame(stickToBottom);
  });

  useAuiEvent("threads.selectionChanged", () => {
    followingRef.current = true;
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;

    if (viewport === null || content === null) {
      return;
    }

    const stopFollowing = (): void => {
      followingRef.current = false;
    };

    const onWheel = (event: WheelEvent): void => {
      if (event.deltaY < 0) {
        stopFollowing();
      }
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (CHAT_FOLLOW.scrollUpKeys.includes(event.key)) {
        stopFollowing();
      }
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (event.target === viewport) {
        stopFollowing();
      }
    };

    const onScroll = (): void => {
      const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;

      if (distance <= CHAT_FOLLOW.bottomThresholdPx) {
        followingRef.current = true;
      }
    };

    const resize = new ResizeObserver(stickToBottom);

    resize.observe(content);
    viewport.addEventListener("wheel", onWheel, { passive: true });
    viewport.addEventListener("keydown", onKeyDown);
    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("scroll", onScroll, { passive: true });
    viewport.addEventListener("load", stickToBottom, true);

    return () => {
      resize.disconnect();
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("keydown", onKeyDown);
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("scroll", onScroll);
      viewport.removeEventListener("load", stickToBottom, true);
    };
  }, [stickToBottom]);

  return { viewportRef, contentRef };
}
