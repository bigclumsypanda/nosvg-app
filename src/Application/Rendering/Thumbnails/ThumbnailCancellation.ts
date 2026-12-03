export class ThumbnailCancellation
{
  static isAborted(signal: AbortSignal | undefined): boolean
  {
    return signal?.aborted === true;
  }
}
