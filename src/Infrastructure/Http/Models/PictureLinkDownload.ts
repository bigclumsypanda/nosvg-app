import { PictureLinkPolicy } from "@/Application/Security/Paths/PictureLinkPolicy";

import { PICTURE_DOWNLOAD } from "../Config/PictureDownloadConfig";
import type { SingleHopFetch } from "../Types/SingleHopFetch";

// Follows redirects itself so every hop, another host included, passes `PictureLinkPolicy` before it is fetched.
export class PictureLinkDownload
{
  static async run(fetchOnce: SingleHopFetch, url: string, signal: AbortSignal): Promise<Uint8Array>
  {
    let target = PictureLinkPolicy.check(url);

    for (let hop = 0;; hop += 1) {
      signal.throwIfAborted();

      const response = await fetchOnce(target.href, signal);

      if (!PICTURE_DOWNLOAD.redirectStatuses.has(response.status)) {
        return PictureLinkDownload.body(response, target);
      }

      const location = response.headers.get("location");

      await response.body?.cancel();

      if (location === null || hop >= PICTURE_DOWNLOAD.maxRedirects) {
        throw new Error(`${target.host} redirected too often or without a target`);
      }

      target = PictureLinkPolicy.check(new URL(location, target).href);
    }
  }

  private static async body(response: Response, target: URL): Promise<Uint8Array>
  {
    if (!response.ok) {
      await response.body?.cancel();

      throw new Error(`${target.host} answered ${response.status} ${response.statusText}`.trim());
    }

    return new Uint8Array(await response.arrayBuffer());
  }
}
