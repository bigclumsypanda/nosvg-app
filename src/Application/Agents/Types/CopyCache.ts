import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { NoSvgToolHandler } from "./NoSvgToolHandler";

export type CopyCache = Map<string, { readonly source: TransactionEngine; readonly target: TransactionEngine; readonly handler: NoSvgToolHandler }>;
