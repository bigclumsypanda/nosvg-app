import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

import { DEFAULT_EXPORT_PREFS } from "../Config/DefaultExportPrefs";
import type { DocumentDraft } from "../Interfaces/DocumentDraft";
import type { SelectionDraft } from "../Interfaces/SelectionDraft";
import type { SelectionModel } from "../Interfaces/SelectionModel";
import { InspectorNumberFormat } from "./InspectorNumberFormat";
import { MixedValueGuard } from "./MixedValueGuard";

export class SelectionDraftFactory
{
  static selection(model: SelectionModel): SelectionDraft
  {
    const first = model.roots[0];

    return {
      name: first?.name ?? "",
      x: model.bounds === null ? "" : InspectorNumberFormat.format(model.bounds.x),
      y: model.bounds === null ? "" : InspectorNumberFormat.format(model.bounds.y),
      width: model.bounds === null ? "" : InspectorNumberFormat.format(model.bounds.width),
      height: model.bounds === null ? "" : InspectorNumberFormat.format(model.bounds.height),
      rotation: MixedValueGuard.is(model.rotation) ? "" : InspectorNumberFormat.format(model.rotation),
      scaleX: MixedValueGuard.is(model.scales.x) ? "" : InspectorNumberFormat.format(model.scales.x),
      scaleY: MixedValueGuard.is(model.scales.y) ? "" : InspectorNumberFormat.format(model.scales.y),
      opacity: MixedValueGuard.is(model.opacity) ? "" : InspectorNumberFormat.format(model.opacity),
    };
  }

  static document(manifest: NoSvgManifest): DocumentDraft
  {
    const exportPrefs = { ...DEFAULT_EXPORT_PREFS, ...manifest.export };

    return {
      name: manifest.document.name,
      minX: InspectorNumberFormat.format(manifest.canvas.viewBox.minX),
      minY: InspectorNumberFormat.format(manifest.canvas.viewBox.minY),
      viewWidth: InspectorNumberFormat.format(manifest.canvas.viewBox.width),
      viewHeight: InspectorNumberFormat.format(manifest.canvas.viewBox.height),
      canvasWidth: InspectorNumberFormat.format(manifest.canvas.width),
      canvasHeight: InspectorNumberFormat.format(manifest.canvas.height),
      exportScale: InspectorNumberFormat.format(exportPrefs.scale),
    };
  }
}
