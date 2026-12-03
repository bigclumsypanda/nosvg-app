import type { ThumbnailRecord } from "@/Application/Persistence/Interfaces/ThumbnailRecord";

export interface HomeDocument
{
  readonly id: string;
  readonly filePath: string;
  readonly fileName: string;
  readonly title: string;
  readonly lastEditedAt: string | null;
  readonly lastOpenedAt: string;
  readonly isMissing: boolean;
  readonly thumbnail: ThumbnailRecord | null;
}
