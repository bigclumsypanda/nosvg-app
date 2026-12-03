import type { ReactNode } from "react";

import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { HomeSettingsView } from "../Types/HomeSettingsView";

export interface HomeSettingsSlot
{
  readonly pages: Readonly<Record<HomeSettingsView, ReactNode>>;
  readonly status: AgentSetupStatus;
}
