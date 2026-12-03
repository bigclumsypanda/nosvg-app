import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";

import type { McpImageSource } from "./McpImageSource";
import type { McpResultFileStore } from "./McpResultFileStore";

export interface McpProjectAccess
{
  readonly images: McpImageSource;
  readonly files: McpResultFileStore;
  readonly pictures: PictureTranscoder;
}
