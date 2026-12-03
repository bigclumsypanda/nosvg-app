export interface PictureTranscoder
{
  toPng(bytes: Uint8Array): Promise<Uint8Array>;
}
