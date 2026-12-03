import type { TransactionEvent } from "./TransactionEvent";

export type TransactionEventListener = (event: TransactionEvent) => void;
