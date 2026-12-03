import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

export const DEFAULT_BACKGROUND: RenderBackground = { kind: "transparent" };
export const DEFAULT_MAX_CACHE_BYTES = 64 * 1024 * 1024;
export const MAX_RENDER_MANY_CONCURRENCY = 4;
