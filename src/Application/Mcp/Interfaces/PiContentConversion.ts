import type { ImageContent, TextContent } from "@earendil-works/pi-ai";

export interface PiContentConversion
{
  readonly content: readonly (TextContent | ImageContent)[];
  readonly summary: string;
  readonly truncated: boolean;
}
