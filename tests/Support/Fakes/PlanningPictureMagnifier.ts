import { PictureMagnifierView } from "@/Application/Chat/Images/PictureMagnifierView";
import type { MagnifiedPicture } from "@/Application/Chat/Interfaces/MagnifiedPicture";
import type { MagnifierRequest } from "@/Application/Chat/Interfaces/MagnifierRequest";
import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { PictureSize } from "@/Application/Chat/Interfaces/PictureSize";
import type { MagnifierSource } from "@/Application/Chat/Types/MagnifierSource";

export class PlanningPictureMagnifier implements PictureMagnifier
{
  readonly calls: { readonly source: MagnifierSource; readonly request: MagnifierRequest }[] = [];
  private readonly picture: PictureSize;

  constructor(picture: PictureSize = { width: 1000, height: 800 })
  {
    this.picture = picture;
  }

  magnify(source: MagnifierSource, request: MagnifierRequest): Promise<MagnifiedPicture>
  {
    this.calls.push({ source, request });

    try {
      const space = request.space ?? this.picture;
      const plan = PictureMagnifierView.plan(this.picture, request.region, space, source.kind);
      const picked = (request.pick ?? []).map((point) => ({ ...point, hex: PictureMagnifierView.locate(point, this.picture, space) === null ? null : "#3366CC" }));

      return Promise.resolve({
        mediaType: "image/png",
        dataBase64: "TUFHTklGSUVE",
        region: plan.region,
        picture: space,
        shown: plan.output,
        zoom: plan.zoom,
        colors: [{ hex: "#3366CC", share: 1 }],
        transparent: 0,
        picked,
        grid: request.grid === true ? { step: 10, offset: { x: 22, y: 22 } } : null,
      });
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }
}
