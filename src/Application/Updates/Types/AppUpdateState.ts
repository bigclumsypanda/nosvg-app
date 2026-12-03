import type { AppUpdateRelease } from "@/Application/Ports/Interfaces/AppUpdateRelease";

import type { AppUpdateStep } from "./AppUpdateStep";

export type AppUpdateState =
  | { readonly phase: "idle" }
  | { readonly phase: "checking" }
  | { readonly phase: "upToDate" }
  | { readonly phase: "unsupported" }
  | { readonly phase: "available"; readonly release: AppUpdateRelease }
  | { readonly phase: "downloading"; readonly release: AppUpdateRelease; readonly progress: number | null }
  | { readonly phase: "ready"; readonly release: AppUpdateRelease }
  | { readonly phase: "installing"; readonly release: AppUpdateRelease }
  | { readonly phase: "failed"; readonly step: AppUpdateStep; readonly release: AppUpdateRelease | null };
