import type { StoredMutationResult } from "../Interfaces/StoredMutationResult";

export type ReplayCheck = { readonly replay: StoredMutationResult } | { readonly conflict: string } | null;
