import { describe, expect, it } from "vitest";

import { ChatDocumentPreparer } from "@/Application/Chat/Documents/ChatDocumentPreparer";
import { ChatAttachmentSanitizer } from "@/Application/Chat/Persistence/ChatAttachmentSanitizer";

describe("ChatDocumentPreparer", () => {
  it("extracts UTF-8 text, bounds it, and survives the persistence boundary", async () => {
    const file = new File(["\uFEFFКорабль\n", "A".repeat(30_000)], "notes.txt", { type: "text/plain" });
    const attachment = await ChatDocumentPreparer.prepare(file);
    const restored = ChatAttachmentSanitizer.sanitize(JSON.parse(JSON.stringify(attachment)));

    expect(attachment.mediaType).toBe("text/plain");
    expect(attachment.documentText).toContain("Корабль");
    expect(attachment.documentText).toContain("[Document truncated]");
    expect(attachment.documentText?.length).toBeLessThan(24_040);
    expect(restored).toEqual(attachment);
    expect(ChatAttachmentSanitizer.sanitize({ ...attachment, thumbnailDataUrl: "data:image/png;base64,aGVsbG8=" })?.thumbnailDataUrl).toBeNull();
  });

  it("rejects binary data disguised as text", async () => {
    const file = new File([new Uint8Array([0, 255, 1])], "notes.txt", { type: "text/plain" });

    await expect(ChatDocumentPreparer.prepare(file)).rejects.toThrow("decode-failed");
  });

  it("rejects unsupported extensions", async () => {
    const file = new File(["hello"], "script.html", { type: "text/html" });

    await expect(ChatDocumentPreparer.prepare(file)).rejects.toThrow("unsupported-document");
  });
});
