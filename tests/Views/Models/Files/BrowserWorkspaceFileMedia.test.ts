import { describe, expect, it } from "vitest";

import { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import { ChatSvgAttachmentPreparer } from "@/Views/Models/Chat/AssistantUi/Runtime/ChatSvgAttachmentPreparer";
import { BrowserWorkspaceFileMedia } from "@/Views/Models/Files/BrowserWorkspaceFileMedia";

function svgOf(megabytes: number): Uint8Array
{
  const drawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

  return new TextEncoder().encode(`<!--${"x".repeat(megabytes * 1024 * 1024)}-->${drawing}`);
}

describe("BrowserWorkspaceFileMedia", () => {
  it("takes a project SVG above the chat attachment limit, which a chat attachment refuses", async () => {
    const bytes = svgOf(9);
    const chat = new ChatSvgAttachmentPreparer(new ReferenceImagePreparer());

    await expect(chat.prepare(new File([bytes.slice()], "big.svg", { type: "image/svg+xml" }))).rejects.toThrow("too-large");
    await expect(new BrowserWorkspaceFileMedia().prepareVector("big.svg", bytes)).rejects.not.toThrow("too-large");
  });
});
