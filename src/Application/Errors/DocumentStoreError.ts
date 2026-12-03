import type { SchemaIssue } from "@/Domain/Document/Interfaces/SchemaIssue";

import type { DocumentStoreErrorKind } from "./Types/DocumentStoreErrorKind";
import type { SaveIoKind } from "./Types/SaveIoKind";

export class DocumentStoreError extends Error
{
  readonly kind: DocumentStoreErrorKind;
  readonly issues?: readonly SchemaIssue[];
  readonly resourceName?: string;
  readonly ioKind?: SaveIoKind;
  readonly conflictModifiedAt?: string;
  readonly conflictSizeBytes?: number;
  readonly conflictSha256?: string;

  constructor(kind: DocumentStoreErrorKind, message: string, extras: {
    readonly issues?: readonly SchemaIssue[];
    readonly resourceName?: string;
    readonly ioKind?: SaveIoKind;
    readonly conflictModifiedAt?: string;
    readonly conflictSizeBytes?: number;
    readonly conflictSha256?: string;
  } = {})
  {
    super(message);
    this.name = "DocumentStoreError";
    this.kind = kind;
    this.issues = extras.issues;
    this.resourceName = extras.resourceName;
    this.ioKind = extras.ioKind;
    this.conflictModifiedAt = extras.conflictModifiedAt;
    this.conflictSizeBytes = extras.conflictSizeBytes;
    this.conflictSha256 = extras.conflictSha256;
  }
}
