export type DocumentStoreErrorKind =
  | "invalid_archive"
  | "schema_error"
  | "svg_error"
  | "missing_resource"
  | "open_io"
  | "serialize_failed"
  | "self_validation"
  | "save_io"
  | "external_conflict"
  | "target_missing";
