import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderLayerSurfaceRequest } from "@/Application/Ports/Interfaces/RenderLayerSurfaceRequest";
import type { RenderLayerSurfaceResult } from "@/Application/Ports/Interfaces/RenderLayerSurfaceResult";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { BinaryPayload } from "../Models/BinaryPayload";
import { FontPayloadEncoder } from "../Models/FontPayloadEncoder";

export class RenderingAdapter
{
  static create(): RendererAccessPort
  {
    let renderJobSequence = 0;

    const nextRenderJobId = (): string => {
      renderJobSequence += 1;

      return `render-${renderJobSequence}`;
    };

    async function cancelRender(jobId: string): Promise<void>
    {
      try {
        await invoke<void>("svg.cancel_render", { request: { jobId } });
      } catch (error) {
        throw NativeErrorMapper.fromPayload(error);
      }
    }

    return {
      engineCompatibilityKey: RENDER_ENGINE_COMPATIBILITY_KEY,

      async renderPng(request: RenderPngRequest): Promise<RenderPngResult>
      {
        const jobId = request.jobId ?? nextRenderJobId();

        if (request.signal?.aborted === true) {
          throw new RenderError("cancelled", "render request was cancelled before it started");
        }

        const cancel = (): void => {
          void cancelRender(jobId).catch(() => undefined);
        };

        request.signal?.addEventListener("abort", cancel, { once: true });

        try {
          const result = await invoke<RenderPngResult>("svg.render_png", {
            request: {
              svg: request.svg,
              sanitized: request.sanitized ?? false,
              revision: request.revision ?? 0,
              width: request.width ?? null,
              height: request.height ?? null,
              scale: request.scale ?? null,
              bounds: request.bounds ?? null,
              background: request.background
                ?? (request.backgroundColor === undefined ? { kind: "transparent" } : { kind: "solid", color: request.backgroundColor }),
              fonts: {
                loadSystemFonts: request.fonts?.loadSystemFonts ?? false,
                bundledFonts: FontPayloadEncoder.encode(request.fonts?.bundledFonts ?? []),
              },
              purpose: request.purpose ?? "export",
              jobId,
            },
          });

          if (RenderingAdapter.isRenderAborted(request.signal)) {
            throw new RenderError("cancelled", "render request was cancelled before publication");
          }

          return {
            ...result,
            bytes: BinaryPayload.toBytes(result.bytes) ?? new Uint8Array(),
            warnings: result.warnings ?? [],
          };
        } catch (error) {
          if (error instanceof RenderError) {
            throw error;
          }

          throw NativeErrorMapper.fromPayload(error);
        } finally {
          request.signal?.removeEventListener("abort", cancel);
        }
      },

      async renderLayerSurface(request: RenderLayerSurfaceRequest): Promise<RenderLayerSurfaceResult>
      {
        const jobId = request.jobId ?? nextRenderJobId();

        if (request.signal?.aborted === true) {
          throw new RenderError("cancelled", "layer surface request was cancelled before it started");
        }

        const cancel = (): void => {
          void cancelRender(jobId).catch(() => undefined);
        };

        request.signal?.addEventListener("abort", cancel, { once: true });

        try {
          const result = await invoke<RenderLayerSurfaceResult>("svg.render_layer_surface", {
            request: {
              svg: request.svg,
              sanitized: request.sanitized ?? false,
              revision: request.revision ?? 0,
              width: request.width,
              height: request.height,
              encoding: request.encoding,
              fonts: {
                loadSystemFonts: request.fonts?.loadSystemFonts ?? false,
                bundledFonts: FontPayloadEncoder.encode(request.fonts?.bundledFonts ?? []),
              },
              jobId,
            },
          });

          if (RenderingAdapter.isRenderAborted(request.signal)) {
            throw new RenderError("cancelled", "layer surface request was cancelled before publication");
          }

          if (result.kind === "empty") {
            return { ...result, warnings: result.warnings ?? [] };
          }

          return {
            ...result,
            bytes: BinaryPayload.toBytes(result.bytes) ?? new Uint8Array(),
            warnings: result.warnings ?? [],
          };
        } catch (error) {
          if (error instanceof RenderError) {
            throw error;
          }

          throw NativeErrorMapper.fromPayload(error);
        } finally {
          request.signal?.removeEventListener("abort", cancel);
        }
      },

      cancelRender,
    };
  }

  private static isRenderAborted(signal: AbortSignal | undefined): boolean
  {
    return signal?.aborted === true;
  }
}
