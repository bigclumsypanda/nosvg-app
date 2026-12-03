import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";

export type ThumbnailWarningCode = RenderWarning["code"] | "cache_persist_failed" | "render_failed" | "cancelled";
