import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

import type { PictureDownloadPort } from "@/Application/Ports/Interfaces/PictureDownloadPort";
import { PictureLinkDownload } from "@/Infrastructure/Http/Models/PictureLinkDownload";

export class PictureDownloadAdapter
{
  static create(): PictureDownloadPort
  {
    return {
      downloadPicture: (url, signal) => PictureLinkDownload.run((hop, hopSignal) => tauriFetch(hop, { method: "GET", signal: hopSignal, maxRedirections: 0 }), url, signal),
    };
  }
}
