import type { ThumbnailWarning } from "../Interfaces/ThumbnailWarning";

export type ThumbnailOutcome = {
  readonly status: "ready";
  readonly cacheKey: string;
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly warnings: readonly ThumbnailWarning[];
} | {
  readonly status: "placeholder" | "stale";
  readonly cacheKey: string;
  readonly warnings: readonly ThumbnailWarning[];
};
