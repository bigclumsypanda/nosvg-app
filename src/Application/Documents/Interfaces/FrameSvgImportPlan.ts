import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface FrameSvgImportPlan
{
  readonly layerName: string;
  readonly root: SvgElement;
  readonly viewBox: ViewBox;
  readonly layers: Readonly<Record<string, LayerMetadata>>;
  readonly warnings: readonly string[];
  readonly rasterOnly: boolean;
}
