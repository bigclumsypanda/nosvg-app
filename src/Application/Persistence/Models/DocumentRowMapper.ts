import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { DocumentRecord } from "../Interfaces/DocumentRecord";
import { IndexedPath } from "../Paths/IndexedPath";
import { SqlRowReader } from "./SqlRowReader";

export class DocumentRowMapper
{
  static toRecord(this: void, row: SqlRow): DocumentRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      projectId: SqlRowReader.text(row["project_id"]),
      filePath: IndexedPath.normalize(SqlRowReader.requiredText(row["file_path"], "file_path")),
      fileName: SqlRowReader.requiredText(row["file_name"], "file_name"),
      title: SqlRowReader.text(row["document_title"]),
      contentFingerprint: SqlRowReader.text(row["content_fingerprint"]),
      sizeBytes: SqlRowReader.integer(row["size_bytes"]),
      modifiedAt: SqlRowReader.text(row["modified_at"]),
      isMissing: SqlRowReader.flag(row["is_missing"]),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
    };
  }
}
