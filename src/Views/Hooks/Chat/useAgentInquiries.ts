import { useSyncExternalStore } from "react";

import type { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import type { AgentInquiry } from "@/Application/Agents/Types/AgentInquiry";

const NONE: readonly AgentInquiry[] = [];

export function useAgentInquiries(inquiries: AgentInquiries | undefined): readonly AgentInquiry[]
{
  return useSyncExternalStore((listener) => inquiries?.subscribe(listener) ?? (() => undefined), () => inquiries?.snapshot() ?? NONE);
}
