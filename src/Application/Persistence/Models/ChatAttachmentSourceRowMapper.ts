import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import type { ChatAttachmentSourceRecord } from "../Interfaces/ChatAttachmentSourceRecord";
import type { ChatAttachmentSourceKind } from "../Types/ChatAttachmentSourceKind";
import { SqlRowReader } from "./SqlRowReader";

export class ChatAttachmentSourceRowMapper
{
  static toRecord(this: void, row: SqlRow): ChatAttachmentSourceRecord
  {
    const kind: ChatAttachmentSourceKind = SqlRowReader.requiredText(row["kind"], "kind") === "svg" ? "svg" : "raster";

    return {
      attachmentId: SqlRowReader.requiredText(row["attachment_id"], "attachment_id"),
      kind,
      mediaType: SqlRowReader.requiredText(row["media_type"], "media_type"),
      width: SqlRowReader.integer(row["width"]) ?? 0,
      height: SqlRowReader.integer(row["height"]) ?? 0,
      data: SqlRowReader.requiredText(row["data"], "data"),
    };
  }
}
