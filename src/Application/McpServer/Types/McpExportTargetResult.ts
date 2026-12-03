import type { McpExportTarget } from "../Interfaces/McpExportTarget";

export type McpExportTargetResult = { readonly ok: true; readonly target: McpExportTarget } | { readonly ok: false; readonly error: string };
