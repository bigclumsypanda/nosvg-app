import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";
import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";
import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";
import type { RenderPurpose } from "@/Application/Ports/Types/RenderPurpose";

export interface RenderPngRequest
{
  readonly svg: string;
  readonly sanitized: boolean;
  readonly revision: number;
  readonly width?: number;
  readonly height?: number;
  readonly scale?: number;
  readonly bounds?: RenderBounds;
  readonly background?: RenderBackground;
  readonly fonts?: RenderFontConfig;
  readonly purpose?: RenderPurpose;
  readonly jobId?: string;
  readonly signal?: AbortSignal;
  readonly backgroundColor?: string;
}
