import type { SchemaIssue } from "@/Domain/Document/Interfaces/SchemaIssue";

import type { DocumentStoreErrorKind } from "../Types/DocumentStoreErrorKind";
import type { SaveIoKind } from "../Types/SaveIoKind";

export interface DocumentStoreErrorPayload
{
  readonly kind: DocumentStoreErrorKind;
  readonly message: string;
  readonly issues?: readonly SchemaIssue[];
  readonly name?: string;
  readonly ioKind?: SaveIoKind;
  readonly modifiedAt?: string;
  readonly sizeBytes?: number;
  readonly sha256?: string;
}
