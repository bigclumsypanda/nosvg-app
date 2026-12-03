import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

export type ChatAttachmentFrameTarget = { readonly ok: true; readonly frameId: string; readonly engine: TransactionEngine } | { readonly ok: false; readonly error: string };
