import { describe, expect, it } from "vitest";

import { EmbeddedRasterMissingError } from "@/Application/Agents/Models/EmbeddedRasterMissingError";
import { EmbeddedRasterVault } from "@/Application/Agents/Models/EmbeddedRasterVault";

const PNG = `data:image/png;base64,${"iVBORw0KGgo".repeat(40)}`;
const JPEG = `data:image/jpeg;base64,${"/9j/4AAQSkZJRg".repeat(40)}`;

describe("EmbeddedRasterVault", () => {
  it("replaces embedded bitmaps with stable short tokens and restores them exactly", () => {
    const svg = `<g><image href="${PNG}" width="10" height="10"/><image href="${JPEG}"/></g>`;
    const elided = EmbeddedRasterVault.elide(svg);

    expect(elided).not.toContain("base64");
    expect(elided).toMatch(/href="nosvg:embedded\/[a-z0-9]+-[a-z0-9]+"/);
    expect(elided.length).toBeLessThan(200);
    expect(EmbeddedRasterVault.elide(svg)).toBe(elided);
    expect(EmbeddedRasterVault.restore(elided)).toBe(svg);
  });

  it("gives different images different tokens", () => {
    expect(EmbeddedRasterVault.elide(PNG)).not.toBe(EmbeddedRasterVault.elide(JPEG));
  });

  it("leaves tiny data URIs and ordinary text alone", () => {
    const tiny = "data:image/png;base64,AAAA";

    expect(EmbeddedRasterVault.elide(`<image href="${tiny}"/>`)).toContain(tiny);
    expect(EmbeddedRasterVault.restore('<rect fill="#FF0000"/>')).toBe('<rect fill="#FF0000"/>');
  });

  it("refuses a token it never issued instead of silently dropping the image", () => {
    expect(() => EmbeddedRasterVault.restore('<image href="nosvg:embedded/zzz-1"/>')).toThrow(EmbeddedRasterMissingError);
  });

  it("maps nested tool values and keeps untouched values identical", () => {
    const untouched = { name: "Sun", parts: ["a", "b"] };

    expect(EmbeddedRasterVault.elideValue(untouched)).toBe(untouched);

    const elided = EmbeddedRasterVault.elideValue({ data: { svg: `<image href="${PNG}"/>`, list: [PNG] } });
    expect(JSON.stringify(elided)).not.toContain("base64");
    expect(EmbeddedRasterVault.restoreValue(elided)).toEqual({ data: { svg: `<image href="${PNG}"/>`, list: [PNG] } });
  });
});
