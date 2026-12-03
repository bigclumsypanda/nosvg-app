import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import type { DocumentTextLimits } from "../Interfaces/DocumentTextLimits";

export class DocumentTextExtractor
{
  static async extract(bytes: Uint8Array, mediaType: string, limits: DocumentTextLimits): Promise<string>
  {
    if (mediaType === "application/pdf") {
      return DocumentTextExtractor.pdfText(bytes, limits);
    }

    return DocumentTextExtractor.plainText(bytes);
  }

  private static plainText(bytes: Uint8Array): string
  {
    if (bytes.includes(0)) {
      throw new Error("decode-failed");
    }

    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/u, "");
    } catch {
      throw new Error("decode-failed");
    }
  }

  private static async pdfText(bytes: Uint8Array, limits: DocumentTextLimits): Promise<string>
  {
    if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
      throw new Error("signature-mismatch");
    }

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      // pdf.js takes ownership of (detaches) the buffer it reads; pass a copy so the caller's bytes stay intact.
      const task = pdfjs.getDocument({ data: bytes.slice() });
      const document = await task.promise;

      try {
        const pages: string[] = [];
        let length = 0;

        for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, limits.maxPages); pageNumber++) {
          const page = await document.getPage(pageNumber);
          const content = await page.getTextContent();
          const text = content.items.map((item) => "str" in item ? item.str : "").join(" ").trim();

          if (text.length > 0) {
            pages.push(`[Page ${pageNumber}]\n${text}`);
            length += text.length;
          }

          if (length >= limits.maxChars) {
            break;
          }
        }

        return pages.join("\n\n");
      } finally {
        await task.destroy();
      }
    } catch {
      throw new Error("decode-failed");
    }
  }
}
