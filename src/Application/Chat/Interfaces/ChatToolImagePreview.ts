export interface ChatToolImagePreview
{
  readonly mediaType: "image/png" | "image/jpeg";
  readonly dataBase64: string;
  readonly width: number;
  readonly height: number;
  readonly layerId: string;
}
