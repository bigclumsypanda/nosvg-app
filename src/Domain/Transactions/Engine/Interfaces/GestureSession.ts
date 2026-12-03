import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface GestureSession
{
  readonly gestureId: string;
  readonly kind: string;
  readonly base: DocumentState;
  overlay: DocumentState;
  readonly operations: DocumentOperation[];
}
