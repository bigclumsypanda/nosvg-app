import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

export class BundledFontFaces
{
  private static registered = false;

  static register(): void
  {
    if (BundledFontFaces.registered || typeof document === "undefined" || document.fonts === undefined) {
      return;
    }

    BundledFontFaces.registered = true;

    for (const font of TextFontCatalog.fonts) {
      for (const weight of TextFontCatalog.weightsOf(font)) {
        const face = new FontFace(font.family, `url(${TextFontCatalog.faceUrl(font, weight) ?? ""})`, { weight, style: "normal", display: "swap" });

        void face.load().then((loaded) => document.fonts.add(loaded)).catch((error: unknown) => {
          console.warn("[nosvg] bundled font failed to load:", font.family, weight, error);
        });
      }
    }
  }
}
