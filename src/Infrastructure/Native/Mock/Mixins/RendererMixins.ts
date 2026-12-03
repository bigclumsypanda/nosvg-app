import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { RenderLayerSurfaceRequest } from "@/Application/Ports/Interfaces/RenderLayerSurfaceRequest";
import type { RenderLayerSurfaceResult } from "@/Application/Ports/Interfaces/RenderLayerSurfaceResult";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const rendererMockMethods = {
  renderPng(this: MockNativeBridge, request: RenderPngRequest): Promise<RenderPngResult>
  {
    this.calls.push("renderPng");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (request.signal?.aborted === true || this.isRenderCancelled(request.jobId)) {
      return Promise.reject(new RenderError("cancelled", "render request was cancelled"));
    }

    if (request.sanitized !== true) {
      return Promise.reject(new RenderError("input_not_sanitized", "native rendering accepts only sanitized SVG"));
    }

    const width = request.width ?? 1;
    const height = request.height ?? 1;

    return Promise.resolve({
      bytes: new Uint8Array([137, 80, 78, 71]),
      width,
      height,
      revision: request.revision ?? 0,
      engineCompatibilityKey: RENDER_ENGINE_COMPATIBILITY_KEY,
      warnings: [],
    });
  },

  cancelRender(this: MockNativeBridge, jobId: string): Promise<void>
  {
    this.calls.push("cancelRender");
    this.cancelledRenderJobs.add(jobId);

    return Promise.resolve();
  },

  renderLayerSurface(this: MockNativeBridge, request: RenderLayerSurfaceRequest): Promise<RenderLayerSurfaceResult>
  {
    this.calls.push("renderLayerSurface");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (request.signal?.aborted === true || this.isRenderCancelled(request.jobId)) {
      return Promise.reject(new RenderError("cancelled", "layer surface request was cancelled"));
    }

    if (request.sanitized !== true) {
      return Promise.reject(new RenderError("input_not_sanitized", "native rendering accepts only sanitized SVG"));
    }

    if (request.width <= 0 || request.height <= 0) {
      return Promise.reject(new RenderError("invalid_request", "layer surface dimensions must be positive"));
    }

    if (request.encoding === "png") {
      return Promise.resolve({
        kind: "content",
        x: 0,
        y: 0,
        width: request.width,
        height: request.height,
        bytes: new Uint8Array([137, 80, 78, 71]),
        encoding: "png",
        revision: request.revision ?? 0,
        warnings: [],
      });
    }

    return Promise.resolve({
      kind: "content",
      x: 0,
      y: 0,
      width: request.width,
      height: request.height,
      bytes: new Uint8Array([255, 0, 0, 255]),
      encoding: "rgba8",
      revision: request.revision ?? 0,
      warnings: [],
    });
  },
};
