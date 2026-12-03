export type McpImageOrigin = { readonly kind: "file"; readonly fileId: string } | { readonly kind: "render"; readonly frameId: string; readonly layerId: string | null };
