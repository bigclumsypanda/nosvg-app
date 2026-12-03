import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { PreferenceRecord } from "../Interfaces/PreferenceRecord";
import { SqlRowReader } from "./SqlRowReader";

export class PreferenceRowMapper
{
  static toRecord(this: void, row: SqlRow): PreferenceRecord
  {
    return {
      key: SqlRowReader.requiredText(row["key"], "key"),
      value: SqlRowReader.requiredText(row["value"], "value"),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
    };
  }
}
