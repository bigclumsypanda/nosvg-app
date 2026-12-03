import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { RecentDocumentRecord } from "../Interfaces/RecentDocumentRecord";
import type { RecentRecord } from "../Interfaces/RecentRecord";
import { SqlRowReader } from "./SqlRowReader";

export class RecentRowMapper
{
  static toRecord(this: void, row: SqlRow): RecentRecord
  {
    return {
      documentId: SqlRowReader.requiredText(row["document_id"], "document_id"),
      openedAt: SqlRowReader.requiredText(row["opened_at"], "opened_at"),
      editedAt: SqlRowReader.text(row["edited_at"]),
      openCount: SqlRowReader.integer(row["open_count"]) ?? 1,
      pinned: SqlRowReader.flag(row["pinned"]),
    };
  }

  static toDocumentRecord(this: void, row: SqlRow): RecentDocumentRecord
  {
    return {
      documentId: SqlRowReader.requiredText(row["document_id"], "document_id"),
      filePath: SqlRowReader.requiredText(row["file_path"], "file_path"),
      fileName: SqlRowReader.requiredText(row["file_name"], "file_name"),
      title: SqlRowReader.text(row["document_title"]),
      projectId: SqlRowReader.text(row["project_id"]),
      isMissing: SqlRowReader.flag(row["document_missing"]) || SqlRowReader.flag(row["project_missing"]),
      openedAt: SqlRowReader.requiredText(row["opened_at"], "opened_at"),
      editedAt: SqlRowReader.text(row["edited_at"]),
      openCount: SqlRowReader.integer(row["open_count"]) ?? 1,
      pinned: SqlRowReader.flag(row["pinned"]),
    };
  }
}
