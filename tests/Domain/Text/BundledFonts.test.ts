import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { DEFAULT_TEXT_FONT_ID, TEXT_FONT_ASSET_PATH, TEXT_FONTS } from "@/Domain/Text/Config/TextFonts";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

const CYRILLIC_SAMPLE = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя";

function facePath(file: string): string
{
  return `public${TEXT_FONT_ASSET_PATH}/${file}`;
}

function mappedCodePoints(file: string): Set<number>
{
  const data = readFileSync(facePath(file));
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tables = view.getUint16(4);
  let cmapOffset = 0;

  for (let index = 0; index < tables; index++) {
    const record = 12 + index * 16;
    const tag = String.fromCharCode(data[record]!, data[record + 1]!, data[record + 2]!, data[record + 3]!);

    if (tag === "cmap") {
      cmapOffset = view.getUint32(record + 8);
    }
  }

  expect(cmapOffset).toBeGreaterThan(0);
  const subtables = view.getUint16(cmapOffset + 2);
  const codePoints = new Set<number>();

  for (let index = 0; index < subtables; index++) {
    const encoding = cmapOffset + 4 + index * 8;
    const subtable = cmapOffset + view.getUint32(encoding + 4);

    if (view.getUint16(subtable) !== 4) {
      continue;
    }

    const segments = view.getUint16(subtable + 6) / 2;
    const ends = subtable + 14;
    const starts = ends + segments * 2 + 2;

    for (let segment = 0; segment < segments; segment++) {
      const start = view.getUint16(starts + segment * 2);
      const end = view.getUint16(ends + segment * 2);

      for (let code = start; code <= end && code !== 0xFFFF; code++) {
        codePoints.add(code);
      }
    }
  }

  return codePoints;
}

describe("bundled fonts", () => {
  it("ships every face the catalog advertises", () => {
    for (const font of TEXT_FONTS) {
      for (const weight of TextFontCatalog.weightsOf(font)) {
        expect(existsSync(facePath(font.faces[weight]!)), `${font.label} ${weight}`).toBe(true);
      }
    }
  });

  it("files a redistribution license for every family", () => {
    for (const font of TEXT_FONTS) {
      const face = font.faces["400"] ?? "";
      const stem = face.replace(/-\d+\.ttf$/, "");

      expect(existsSync(`public${TEXT_FONT_ASSET_PATH}/licenses/${stem}-OFL.txt`), font.label).toBe(true);
      expect(font.license.length).toBeGreaterThan(0);
    }
  });

  it("gives every family a regular weight and a usable default", () => {
    for (const font of TEXT_FONTS) {
      expect(font.faces["400"], font.label).toBeDefined();
    }

    expect(TextFontCatalog.byId(DEFAULT_TEXT_FONT_ID)).toBeDefined();
  });

  it("keeps ids, family names and labels unique", () => {
    expect(new Set(TEXT_FONTS.map((font) => font.id)).size).toBe(TEXT_FONTS.length);
    expect(new Set(TEXT_FONTS.map((font) => font.family)).size).toBe(TEXT_FONTS.length);
    expect(new Set(TEXT_FONTS.map((font) => font.label)).size).toBe(TEXT_FONTS.length);
  });

  it("covers Cyrillic in every bundled face", () => {
    for (const font of TEXT_FONTS) {
      for (const weight of TextFontCatalog.weightsOf(font)) {
        const mapped = mappedCodePoints(font.faces[weight]!);
        const missing = [...CYRILLIC_SAMPLE].filter((letter) => !mapped.has(letter.codePointAt(0)!));

        expect(missing, `${font.label} ${weight} is missing ${missing.join("")}`).toEqual([]);
      }
    }
  });

  it("round-trips a family through the artwork spelling", () => {
    for (const font of TEXT_FONTS) {
      expect(TextFontCatalog.idForFamily(TextFontCatalog.familyStack(font))).toBe(font.id);
    }
  });

  it("answers a bold request with a weight the family actually ships", () => {
    const single = TEXT_FONTS.find((font) => TextFontCatalog.weightsOf(font).length === 1);

    expect(TextFontCatalog.resolveWeight(TextFontCatalog.byId("inter"), "700")).toBe("700");

    if (single !== undefined) {
      expect(TextFontCatalog.resolveWeight(single, "700")).toBe("400");
    }
  });
});
