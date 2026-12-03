import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export interface OpenInspectorGesture
{
  readonly gestureId: string;
  readonly ownerKey: string;
  readonly label: string;
  pending: readonly DocumentOperation[] | null;
  readonly sent: DocumentOperation[];
  updated: boolean;
}
