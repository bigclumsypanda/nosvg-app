import type { AgentFocusSignal } from "../Interfaces/AgentFocusSignal";
import type { AgentFocusSource } from "./AgentFocusSource";

export type AgentFocusListener = (signal: AgentFocusSignal, source: AgentFocusSource) => void;
