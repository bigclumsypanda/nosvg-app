import type { StartupResult } from "@/Application/Bootstrap/Interfaces/StartupResult";

export interface StartupState extends StartupResult
{
  retry: () => void;
}
