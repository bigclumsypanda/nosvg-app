import { PictureLinkDownload } from "@/Infrastructure/Http/Models/PictureLinkDownload";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const pictureDownloadMockMethods = {
  downloadPicture(this: MockNativeBridge, url: string, signal: AbortSignal): Promise<Uint8Array>
  {
    const fetchOnce = this.provider.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init));

    return PictureLinkDownload.run((hop, hopSignal) => fetchOnce(hop, { method: "GET", signal: hopSignal, redirect: "manual" }), url, signal);
  },
};
