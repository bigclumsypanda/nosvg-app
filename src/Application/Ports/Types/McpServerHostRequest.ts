export type McpServerHostRequest =
  | { readonly kind: "listTools"; readonly requestId: string }
  | {
    readonly kind: "callTool";
    readonly requestId: string;
    readonly name: string;
    readonly arguments: unknown;
    readonly clientName?: string;
  }
  | { readonly kind: "cancelCall"; readonly requestId: string }
  | { readonly kind: "listResources"; readonly requestId: string; readonly cursor?: string }
  | {
    readonly kind: "listResourceTemplates";
    readonly requestId: string;
  }
  | { readonly kind: "readResource"; readonly requestId: string; readonly uri: string };
