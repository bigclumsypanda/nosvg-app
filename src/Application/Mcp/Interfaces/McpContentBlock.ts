// Other block kinds become an inert summary so a server cannot smuggle executable or path-shaped payloads.
export type McpContentBlock = { readonly type: "text"; readonly text: string } | { readonly type: "image"; readonly mimeType: string; readonly dataBase64: string } | {
  readonly type: "resource";
  readonly uri: string;
  readonly mimeType: string | null;
  readonly text: string | null;
  readonly blobBase64: string | null;
} | { readonly type: "summary"; readonly text: string };
