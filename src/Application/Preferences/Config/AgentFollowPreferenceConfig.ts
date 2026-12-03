import type { AgentFollowPreference } from "../Interfaces/AgentFollowPreference";
import type { AgentFollowMode } from "../Types/AgentFollowMode";

export const AGENT_FOLLOW_MODES: readonly AgentFollowMode[] = ["animated", "instant", "off"];

export const DEFAULT_AGENT_FOLLOW_PREFERENCE: AgentFollowPreference = { mode: "animated" };
