export interface PictureDownloadPort
{
  downloadPicture(url: string, signal: AbortSignal): Promise<Uint8Array>;
}
