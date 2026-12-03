export type McpServerHostReply = { readonly status: "ok"; readonly value: unknown } | { readonly status: "failed"; readonly message: string };
