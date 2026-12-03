import type { FilesPagePreference } from "../Interfaces/FilesPagePreference";

export const FILES_TILE_SIZE = { min: 96, max: 240, step: 8 } as const;

export const DEFAULT_FILES_PAGE_PREFERENCE: FilesPagePreference = { chatAttachmentsInFiles: false, tileSize: 144 };
