export type McpDataUriDecoding = { readonly ok: true; readonly bytes: Uint8Array; readonly mediaType: string | null; readonly name: string | null } | { readonly ok: false; readonly error: string };
