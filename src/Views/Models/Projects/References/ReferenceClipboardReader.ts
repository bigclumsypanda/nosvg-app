import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";

export class ReferenceClipboardReader
{
  static async read(native: (() => Promise<ClipboardImage | null>) | undefined): Promise<Blob | null>
  {
    const fromNative = await ReferenceClipboardReader.readNative(native);

    if (fromNative !== null) {
      return fromNative;
    }

    return ReferenceClipboardReader.readBrowser();
  }

  static fromPasteEvent(data: DataTransfer): Blob | null
  {
    return [...data.files].find((file) => file.type.startsWith("image/")) ?? null;
  }

  private static async readNative(native: (() => Promise<ClipboardImage | null>) | undefined): Promise<Blob | null>
  {
    if (native === undefined) {
      return null;
    }

    try {
      const image = await native();

      return image === null ? null : new Blob([new Uint8Array(image.png)], { type: "image/png" });
    } catch {
      return null;
    }
  }

  private static async readBrowser(): Promise<Blob | null>
  {
    if (typeof navigator === "undefined" || typeof navigator.clipboard?.read !== "function") {
      return null;
    }

    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((candidate) => candidate.startsWith("image/"));

        if (type !== undefined) {
          return await item.getType(type);
        }
      }
    } catch {
    }

    return null;
  }
}
