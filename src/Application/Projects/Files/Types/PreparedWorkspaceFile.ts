import type { WorkspaceFileReading } from "./WorkspaceFileReading";

export type PreparedWorkspaceFile = Exclude<WorkspaceFileReading, { readonly kind: "document" }> | { readonly kind: "document"; readonly parts: readonly string[] };
