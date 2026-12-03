import { describe, expect, it } from "vitest";

import { PictureLinkDownload } from "@/Infrastructure/Http/Models/PictureLinkDownload";

const SIGNAL = new AbortController().signal;

describe("PictureLinkDownload", () => {
  it("follows a redirect to another HTTPS host, checking it, and keeps a signed query string", async () => {
    const asked: string[] = [];

    const bytes = await PictureLinkDownload.run(
      (url) => {
        asked.push(url);

        if (url.startsWith("https://api.example.com/")) {
          return Promise.resolve(new Response(null, { status: 302, headers: { location: "https://cdn.example.net/f.png?X-Amz-Credential=a&X-Amz-Signature=b" } }));
        }

        return Promise.resolve(new Response(new Uint8Array([1, 2])));
      },
      "https://api.example.com/files/f?token=t",
      SIGNAL,
    );

    expect(bytes).toEqual(new Uint8Array([1, 2]));
    expect(asked).toEqual(["https://api.example.com/files/f?token=t", "https://cdn.example.net/f.png?X-Amz-Credential=a&X-Amz-Signature=b"]);
  });

  it("refuses plain HTTP off this computer, also as a redirect target", async () => {
    const redirecting = (): Promise<Response> => Promise.resolve(new Response(null, { status: 301, headers: { location: "http://192.168.1.20/f.png" } }));

    await expect(PictureLinkDownload.run(redirecting, "http://192.168.1.20/f.png", SIGNAL)).rejects.toThrow("only on this computer");
    await expect(PictureLinkDownload.run(redirecting, "https://cdn.example.com/f.png", SIGNAL)).rejects.toThrow("only on this computer");
    await expect(PictureLinkDownload.run(() => Promise.resolve(new Response(new Uint8Array([9]))), "http://localhost:5005/f.png", SIGNAL)).resolves.toEqual(new Uint8Array([9]));
  });
});
