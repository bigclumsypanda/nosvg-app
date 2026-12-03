import { SVG_LIMITS } from "../Config/SvgLimits";
import type { FileDropInput } from "../Interfaces/FileDropInput";

export class BrowserFileDropReader
{
  static async read(files: FileList | readonly File[]): Promise<readonly FileDropInput[]>
  {
    return Promise.all(Array.from(files, async (file) => {
      const isSvg = file.type.toLowerCase() === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

      if (isSvg && file.size > SVG_LIMITS.maxInputBytes) {
        return {
          name: file.name,
          mimeType: file.type,
          error: `SVG exceeds the ${SVG_LIMITS.maxInputBytes} byte size limit`,
        };
      }

      if (isSvg) {
        return { name: file.name, mimeType: file.type, content: await file.text() };
      }

      return { name: file.name, mimeType: file.type, ...(file.type.startsWith("image/") ? { blob: file } : {}) };
    }));
  }
}
