import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";

export interface ClipboardPort
{
  readClipboardImage(): Promise<ClipboardImage | null>;
  readClipboardText(): Promise<string | null>;
}
