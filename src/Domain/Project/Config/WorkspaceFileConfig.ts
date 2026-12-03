import type { WorkspaceFileType } from "../Interfaces/WorkspaceFileType";

// Ids come from the content's SHA-256 so a deleted id never names other content; native validation mirrors this.
export const WORKSPACE_FILE_ID_PATTERN = /^f[0-9a-f]{12,64}$/u;
export const WORKSPACE_FILE_ID_PREFIX = "f";
export const WORKSPACE_FILE_ID_DIGEST_CHARS = 12;

export const WORKSPACE_FILE_LIMITS = {
  maxFiles: 256,
  maxFileBytes: 16 * 1024 * 1024,
  maxTotalBytes: 192 * 1024 * 1024,
  maxNameLength: 128,
} as const;

// Native side checks each file's content against its type; src-tauri/src/format/project/file_types.rs mirrors this.
export const WORKSPACE_FILE_TYPES: readonly WorkspaceFileType[] = [
  { extension: "png", aliases: [], mediaType: "image/png", kind: "image" },
  { extension: "jpg", aliases: ["jpeg"], mediaType: "image/jpeg", kind: "image" },
  { extension: "webp", aliases: [], mediaType: "image/webp", kind: "image" },
  { extension: "gif", aliases: [], mediaType: "image/gif", kind: "image" },
  { extension: "svg", aliases: [], mediaType: "image/svg+xml", kind: "vector" },
  { extension: "pdf", aliases: [], mediaType: "application/pdf", kind: "document" },
  { extension: "txt", aliases: ["text"], mediaType: "text/plain", kind: "document" },
  { extension: "md", aliases: ["markdown"], mediaType: "text/markdown", kind: "document" },
  { extension: "csv", aliases: [], mediaType: "text/csv", kind: "document" },
  { extension: "json", aliases: [], mediaType: "application/json", kind: "document" },
];
