export const PROJECT_FORMAT_ID = "nosvg/project" as const;

export const PROJECT_FORMAT_VERSION = 3;

export const PROJECT_FORMAT_VERSION_WITHOUT_FILES = 2;

// Legacy single-document format: open must reject it explicitly, never migrate silently.
export const LEGACY_DOCUMENT_FORMAT_ID = "nosvg/document" as const;
