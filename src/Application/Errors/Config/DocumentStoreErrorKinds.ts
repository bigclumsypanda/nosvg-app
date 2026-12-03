import type { DocumentStoreErrorKind } from "../Types/DocumentStoreErrorKind";

export const DOCUMENT_STORE_ERROR_KINDS = [
  "invalid_archive",
  "schema_error",
  "svg_error",
  "missing_resource",
  "open_io",
  "serialize_failed",
  "self_validation",
  "save_io",
  "external_conflict",
  "target_missing",
] as const satisfies readonly DocumentStoreErrorKind[];
