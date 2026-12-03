import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import { DEFAULT_AGENT_FOLLOW_PREFERENCE } from "@/Application/Preferences/Config/AgentFollowPreferenceConfig";
import type { AgentFollowMode } from "@/Application/Preferences/Types/AgentFollowMode";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { AgentCanvasCueBus } from "@/Views/Models/Editor/AgentFollow/Models/AgentCanvasCueBus";
import { AgentFollowDirector } from "@/Views/Models/Editor/AgentFollow/Models/AgentFollowDirector";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

import type { AgentFollow } from "./Interfaces/AgentFollow";
import type { AgentFollowInput } from "./Interfaces/AgentFollowInput";

export function useAgentFollow(input: AgentFollowInput): AgentFollow
{
  const preferences = usePreferences();
  const [mode, setModeState] = useState<AgentFollowMode>(DEFAULT_AGENT_FOLLOW_PREFERENCE.mode);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const inputRef = useRef(input);
  inputRef.current = input;
  const activeChatIdRef = useRef<string | null>(null);
  const mcpServerRef = useRef<McpServerController | null>(null);

  useEffect(() => {
    let cancelled = false;

    void preferences.getAgentFollow().then((stored) => {
      if (!cancelled) {
        setModeState(stored.mode);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [preferences]);

  const onModeChange = useCallback((next: AgentFollowMode): void => {
    modeRef.current = next;
    setModeState(next);
    void preferences.setAgentFollow({ mode: next }).catch(() => undefined);
  }, [preferences]);

  const cues = useMemo(() => new AgentCanvasCueBus(), []);

  const director = useMemo(() =>
    new AgentFollowDirector(cues, {
      mode: () => modeRef.current,
      activeChatId: () => activeChatIdRef.current,
      mcpModeActive: () => mcpServerRef.current?.snapshot().modeActive ?? false,
      onFrameFollowed: (frameId) => {
        const { workspaceRef, showCanvas } = inputRef.current;
        const state = workspaceRef.current;
        const frame = state.project?.frames.find((candidate) => (candidate.id as string) === frameId);

        if (frame === undefined) {
          return;
        }

        showCanvas();

        if (state.selection.activeFrameId !== frame.id) {
          state.selectFrame(frame.id);
        }
      },
    }), [cues]);

  const onAgentFocus = useCallback<AgentFocusListener>((signal, source) => director.follow(signal, source), [director]);

  const setActiveChatId = useCallback((chatId: string | null): void => {
    activeChatIdRef.current = chatId;
  }, []);

  const control = useMemo(() => ({ mode, onModeChange }), [mode, onModeChange]);

  return useMemo(() => ({ cues, onAgentFocus, control, setActiveChatId, mcpServerRef }), [control, cues, onAgentFocus, setActiveChatId]);
}
