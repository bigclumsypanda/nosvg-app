export interface NoSvgToolHandlerContext
{
  readonly contextKey: string;
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
}
