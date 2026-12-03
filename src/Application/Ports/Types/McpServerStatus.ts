import type { McpServerExposure } from "./McpServerExposure";

export type McpServerStatus = { readonly state: "stopped" } | {
  readonly state: "running";
  readonly url: string;
  readonly exposure: McpServerExposure;
  readonly port: number;
};
