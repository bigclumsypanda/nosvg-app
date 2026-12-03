import type { AppUpdateRelease } from "../Interfaces/AppUpdateRelease";

export type AppUpdateCheck = { readonly status: "upToDate"; readonly currentVersion: string } | ({ readonly status: "available"; readonly currentVersion: string } & AppUpdateRelease) | {
  readonly status: "unsupported";
  readonly currentVersion: string;
};
