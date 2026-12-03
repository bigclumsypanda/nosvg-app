// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { TrustedArtwork } from "@/Views/Models/Editor/Preview/TrustedArtwork";

describe("trusted preview artwork", () => {
  it("never returns executable input for mounting", () => {
    const result = TrustedArtwork.sanitize('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><rect width="10" height="10" fill="red"/></svg>');

    expect(result.rejected).toBe(false);
    expect(result.markup).not.toContain("script");
    expect(result.markup).not.toContain("onload");
    expect(result.markup).toContain("rect");
  });

  it("mounts an inert SVG when the sanitizer rejects input", () => {
    const result = TrustedArtwork.sanitize("not an svg");

    expect(result.rejected).toBe(true);
    expect(result.markup).toBe('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(result.markup).not.toContain("not an svg");
  });
});
