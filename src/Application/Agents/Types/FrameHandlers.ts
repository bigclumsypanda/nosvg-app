import type { NoSvgToolHandler } from "./NoSvgToolHandler";
import type { SvgToolName } from "./SvgToolName";

export type FrameHandlers = Partial<Record<SvgToolName, NoSvgToolHandler>>;
