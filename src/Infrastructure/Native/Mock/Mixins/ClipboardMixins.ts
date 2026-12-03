import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const clipboardMockMethods = {
  readClipboardImage(this: MockNativeBridge): Promise<ClipboardImage | null>
  {
    this.calls.push("readClipboardImage");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextClipboardImage);
  },

  readClipboardText(this: MockNativeBridge): Promise<string | null>
  {
    this.calls.push("readClipboardText");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextClipboardText);
  },
};
