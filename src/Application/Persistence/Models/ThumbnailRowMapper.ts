import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { ThumbnailRecord } from "../Interfaces/ThumbnailRecord";
import { SqlRowReader } from "./SqlRowReader";

export class ThumbnailRowMapper
{
  static toRecord(this: void, row: SqlRow): ThumbnailRecord
  {
    return {
      documentId: SqlRowReader.requiredText(row["document_id"], "document_id"),
      cacheKey: SqlRowReader.requiredText(row["cache_key"], "cache_key"),
      width: SqlRowReader.integer(row["width"]) ?? 0,
      height: SqlRowReader.integer(row["height"]) ?? 0,
      stale: SqlRowReader.flag(row["stale"]),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
    };
  }
}
