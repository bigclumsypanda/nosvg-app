export class ArtworkRasterizer
{
  static draw(image: HTMLImageElement, size: { readonly width: number; readonly height: number }): HTMLCanvasElement | null
  {
    if (typeof document === "undefined") {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");

    if (context === null) {
      return null;
    }

    context.drawImage(image, 0, 0, size.width, size.height);
    ArtworkRasterizer.flush(context);

    return canvas;
  }

  private static flush(context: CanvasRenderingContext2D): void
  {
    try {
      context.getImageData(0, 0, 1, 1);
    } catch {
    }
  }
}
