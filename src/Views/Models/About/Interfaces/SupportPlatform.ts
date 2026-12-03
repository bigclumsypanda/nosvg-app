import type { LucideIcon } from "lucide-react";

export interface SupportPlatform
{
  readonly id: "tipeee" | "kofi" | "patreon";
  readonly name: string;
  readonly url: string;
  readonly icon: LucideIcon;
}
