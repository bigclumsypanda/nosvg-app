import type { LucideIcon } from "lucide-react";

import type { HomeSettingsView } from "../Types/HomeSettingsView";

export interface HomeOverviewTile
{
  readonly id: string;
  readonly icon: LucideIcon;
  readonly label: string;
  readonly value: string;
  readonly display: "metric" | "status" | "text";
  readonly detail: string;
  readonly tone: "neutral" | "attention" | "live";
  readonly opens: HomeSettingsView | null;
}
