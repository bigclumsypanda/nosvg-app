export interface PreparedVectorFile
{
  readonly svg: string;
  readonly mediaType: string;
  readonly dataBase64: string;
  readonly width: number | null;
  readonly height: number | null;
}
