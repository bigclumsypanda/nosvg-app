export interface RenderFontConfig
{
  readonly loadSystemFonts?: boolean;
  readonly bundledFonts?: readonly Uint8Array[];
  readonly cacheKey?: string;
}
