import type { NoSvgToolHandlerContext } from "../Interfaces/NoSvgToolHandlerContext";
import type { NoSvgToolInput } from "./NoSvgToolInput";
import type { NoSvgToolOutcome } from "./NoSvgToolOutcome";

export type NoSvgToolHandler = (input: NoSvgToolInput, context: NoSvgToolHandlerContext) => Promise<NoSvgToolOutcome>;
