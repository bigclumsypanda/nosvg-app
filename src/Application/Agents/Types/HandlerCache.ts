import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { FrameHandlers } from "./FrameHandlers";

export type HandlerCache = Map<string, { readonly engine: TransactionEngine; readonly handlers: FrameHandlers }>;
