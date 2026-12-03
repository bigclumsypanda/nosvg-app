import { PICTURE_MAGNIFIER } from "@/Application/Chat/Config/PictureMagnifierConfig";
import { MagnifierGridOverlay } from "@/Application/Chat/Images/MagnifierGridOverlay";
import { PictureColorSummary } from "@/Application/Chat/Images/PictureColorSummary";
import { PictureMagnifierView } from "@/Application/Chat/Images/PictureMagnifierView";
import type { MagnifiedPicture } from "@/Application/Chat/Interfaces/MagnifiedPicture";
import type { MagnifierGrid } from "@/Application/Chat/Interfaces/MagnifierGrid";
import type { MagnifierPlan } from "@/Application/Chat/Interfaces/MagnifierPlan";
import type { MagnifierRequest } from "@/Application/Chat/Interfaces/MagnifierRequest";
import type { PickedColor } from "@/Application/Chat/Interfaces/PickedColor";
import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { PicturePoint } from "@/Application/Chat/Interfaces/PicturePoint";
import type { PictureRegion } from "@/Application/Chat/Interfaces/PictureRegion";
import type { PictureSize } from "@/Application/Chat/Interfaces/PictureSize";
import type { MagnifierSource } from "@/Application/Chat/Types/MagnifierSource";
import { SvgCanvasReader } from "@/Application/Documents/Import/SvgCanvasReader";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { CanvasFontEmbedding } from "@/Views/Lib/Fonts/CanvasFontEmbedding";

export class BrowserPictureMagnifier implements PictureMagnifier
{
  async magnify(source: MagnifierSource, request: MagnifierRequest): Promise<MagnifiedPicture>
  {
    return source.kind === "raster" ? this.raster(source.bytes, source.mediaType, request) : this.vector(source.svg, request);
  }

  private async raster(bytes: Uint8Array, mediaType: string, request: MagnifierRequest): Promise<MagnifiedPicture>
  {
    let bitmap: ImageBitmap;

    try {
      bitmap = await createImageBitmap(new Blob([bytes.slice().buffer], { type: mediaType }), { imageOrientation: "from-image" });
    } catch {
      throw new Error("the picture could not be decoded for the magnifier");
    }

    try {
      const picture = { width: bitmap.width, height: bitmap.height };
      const space = request.space ?? picture;
      const plan = PictureMagnifierView.plan(picture, request.region, space, "raster");
      const { crop, output } = plan;

      const canvas = BrowserPictureMagnifier.canvas(output, (context) => {
        context.imageSmoothingEnabled = !plan.crisp;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, output.width, output.height);
      });

      const picks = (request.pick ?? []).map((point) => {
        const at = PictureMagnifierView.locate(point, picture, space);
        const pixel = at === null ? null : { x: Math.floor(at.x), y: Math.floor(at.y) };
        const reading = BrowserPictureMagnifier.picked(point, pixel === null ? null : BrowserPictureMagnifier.pixels(bitmap, { ...pixel, width: 1, height: 1 }));

        return { reading, mark: pixel === null ? null : PictureMagnifierView.onImage({ x: pixel.x + 0.5, y: pixel.y + 0.5 }, plan) };
      });

      return await BrowserPictureMagnifier.result(canvas, plan, space, BrowserPictureMagnifier.pixels(bitmap, crop), picks, request.grid === true);
    } finally {
      bitmap.close();
    }
  }

  private async vector(svg: string, request: MagnifierRequest): Promise<MagnifiedPicture>
  {
    const sanitized = SvgSanitizer.sanitize(svg);

    if (sanitized.errors.length > 0 || sanitized.svg.trim().length === 0) {
      throw new Error("the SVG could not be drawn for the magnifier");
    }

    const root = SvgTreeParser.parse(sanitized.svg).root;
    const { viewBox } = SvgCanvasReader.canvasFromSvg(root).canvas;
    const picture = { width: viewBox.width, height: viewBox.height };
    const space = request.space ?? picture;
    const plan = PictureMagnifierView.plan(picture, request.region, space, "svg");
    const { crop, output } = plan;

    const attrs: (readonly [string, string])[] = [
      ...root.attrs.filter(([name]) => name !== "width" && name !== "height" && name !== "viewBox" && name !== "preserveAspectRatio"),
      ["viewBox", `${viewBox.minX + crop.x} ${viewBox.minY + crop.y} ${crop.width} ${crop.height}`],
      ["width", String(output.width)],
      ["height", String(output.height)],
    ];

    const markup = CanvasFontEmbedding.apply(SvgSerializer.serialize({ root: { ...root, attrs }, trailing: "" }));
    const image = await BrowserPictureMagnifier.load(new Blob([markup], { type: "image/svg+xml" }));
    // WebKit cannot cut a part out of an SVG image, so the drawing is rasterized once on transparency and read from there.
    const drawing = BrowserPictureMagnifier.canvas(output, (context) => context.drawImage(image, 0, 0, output.width, output.height), null);
    const canvas = BrowserPictureMagnifier.canvas(output, (context) => context.drawImage(drawing, 0, 0));

    const picks = (request.pick ?? []).map((point) => {
      const at = PictureMagnifierView.locate(point, picture, space);
      const mark = at === null ? null : PictureMagnifierView.onImage(at, plan);
      const reading = mark === null ? null : BrowserPictureMagnifier.pixels(drawing, { x: Math.floor(mark.x), y: Math.floor(mark.y), width: 1, height: 1 });

      return { reading: BrowserPictureMagnifier.picked(point, reading), mark };
    });

    return BrowserPictureMagnifier.result(canvas, plan, space, BrowserPictureMagnifier.pixels(drawing, { x: 0, y: 0, ...output }), picks, request.grid === true);
  }

  private static pixels(image: CanvasImageSource, rect: PictureRegion): Uint8ClampedArray
  {
    const scale = Math.min(1, PICTURE_MAGNIFIER.colorSampleSide / Math.max(rect.width, rect.height));
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (context === null) {
      throw new Error("the magnifier has no canvas here");
    }

    context.imageSmoothingEnabled = false;
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);

    return context.getImageData(0, 0, width, height).data;
  }

  private static picked(point: PicturePoint, rgba: Uint8ClampedArray | null): PickedColor
  {
    if (rgba === null) {
      return { x: point.x, y: point.y, hex: null };
    }

    const alpha = Math.round(((rgba[3] ?? 0) / 255) * 100) / 100;

    if (alpha === 0) {
      return { x: point.x, y: point.y, hex: null, alpha };
    }

    return { x: point.x, y: point.y, hex: PictureColorSummary.hex(rgba[0] ?? 0, rgba[1] ?? 0, rgba[2] ?? 0), ...(alpha < 1 ? { alpha } : {}) };
  }

  private static load(blob: Blob): Promise<HTMLImageElement>
  {
    const url = URL.createObjectURL(blob);
    const image = new Image();

    return new Promise<HTMLImageElement>((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("the SVG could not be drawn for the magnifier"));
      image.src = url;
    }).finally(() => URL.revokeObjectURL(url));
  }

  private static canvas(size: PictureSize, draw: (context: CanvasRenderingContext2D) => void, backdrop: string | null = PICTURE_MAGNIFIER.backdrop): HTMLCanvasElement
  {
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");

    if (context === null) {
      throw new Error("the magnifier has no canvas here");
    }

    if (backdrop !== null) {
      context.fillStyle = backdrop;
      context.fillRect(0, 0, size.width, size.height);
    }

    draw(context);

    return canvas;
  }

  private static async result(
    canvas: HTMLCanvasElement,
    plan: MagnifierPlan,
    picture: PictureSize,
    pixels: Uint8ClampedArray,
    picks: readonly { readonly reading: PickedColor; readonly mark: PicturePoint | null }[],
    ruled: boolean,
  ): Promise<MagnifiedPicture>
  {
    const picked = picks.map(({ reading, mark }, index) => {
      if (mark === null) {
        return reading;
      }

      BrowserPictureMagnifier.mark(canvas, mark, index + 1);

      return { ...reading, mark: index + 1 };
    });

    let image = canvas;
    let grid: MagnifierGrid | null = null;

    if (ruled) {
      const overlay = MagnifierGridOverlay.svg(canvas.toDataURL("image/png"), plan.output, plan.region);
      const rulers = await BrowserPictureMagnifier.load(new Blob([CanvasFontEmbedding.apply(overlay.svg)], { type: "image/svg+xml" }));

      image = BrowserPictureMagnifier.canvas(overlay, (context) => context.drawImage(rulers, 0, 0, overlay.width, overlay.height));
      grid = overlay.grid;
    }

    const { colors, transparent } = PictureColorSummary.of(pixels);

    return { ...BrowserPictureMagnifier.encode(image), region: plan.region, picture, shown: plan.output, zoom: plan.zoom, colors, transparent, picked, grid };
  }

  private static mark(canvas: HTMLCanvasElement, at: PicturePoint, number: number): void
  {
    const context = canvas.getContext("2d");
    const { color, halo, radius, font } = PICTURE_MAGNIFIER.marker;

    if (context === null) {
      return;
    }

    context.beginPath();
    context.arc(at.x, at.y, radius, 0, Math.PI * 2);
    context.lineWidth = 5;
    context.strokeStyle = halo;
    context.stroke();
    context.lineWidth = 2;
    context.strokeStyle = color;
    context.stroke();
    context.font = font;
    context.lineWidth = 4;
    context.strokeStyle = halo;
    context.strokeText(String(number), at.x + radius + 2, at.y - radius);
    context.fillStyle = color;
    context.fillText(String(number), at.x + radius + 2, at.y - radius);
  }

  private static encode(canvas: HTMLCanvasElement): { readonly mediaType: string; readonly dataBase64: string }
  {
    let dataUrl = canvas.toDataURL("image/png");

    for (const quality of PICTURE_MAGNIFIER.jpegQualities) {
      if (dataUrl.length <= PICTURE_MAGNIFIER.maxDataUrlChars) {
        break;
      }

      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }

    const match = /^data:([^;]+);base64,(.+)$/u.exec(dataUrl);

    if (match?.[1] === undefined || match[2] === undefined) {
      throw new Error("the magnified picture could not be encoded");
    }

    return { mediaType: match[1], dataBase64: match[2] };
  }
}
