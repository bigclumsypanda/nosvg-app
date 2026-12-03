import type { Frame } from "@/Domain/Project/Interfaces/Frame";

export class FrameToolSummary
{
  static listEntry(frame: Frame): Record<string, unknown>
  {
    return {
      frameId: frame.id,
      name: frame.name,
      rect: { ...frame.rect },
      background: { ...frame.background },
      layerCount: Object.keys(frame.content.manifest.layers).length,
    };
  }

  static detail(frame: Frame): Record<string, unknown>
  {
    const layers = Object.values(frame.content.manifest.layers);
    const topNames = layers.slice(0, 8).map((layer) => layer.name);

    return {
      ...FrameToolSummary.listEntry(frame),
      settings: { ...frame.settings },
      canvas: { ...frame.content.manifest.canvas },
      topLayerNames: topNames,
    };
  }
}
