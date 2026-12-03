import type { ExportPrefs } from "@/Domain/Document/Interfaces/ExportPrefs";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { ExportBackgroundColor } from "./ExportBackgroundColor";
import { OperationError } from "./OperationError";
import { OperationTargets } from "./OperationTargets";
import { ParameterOperationErrors } from "./ParameterOperationErrors";

export class DocumentOperations
{
  static applySetCanvas(state: DocumentState, op: Extract<DocumentOperation, { type: "set_canvas" }>): DocumentState
  {
    // `artwork.svg` is authoritative: a manifest-only viewBox edit reverts on save/reopen, so the SVG root changes in the same transaction.
    let artwork = state.artwork;

    if (op.canvas.viewBox !== undefined) {
      const viewBox = op.canvas.viewBox;
      artwork = SvgMutations.setAttribute(artwork, [], "viewBox", `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`);
    }

    const manifest: NoSvgManifest = {
      ...state.manifest,
      canvas: { ...state.manifest.canvas, ...op.canvas },
    };

    return { ...DocumentStateMutations.withManifest(state, manifest), artwork };
  }

  static applySetExport(state: DocumentState, op: Extract<DocumentOperation, { type: "set_export" }>): DocumentState
  {
    const current: ExportPrefs = state.manifest.export ?? {
      scale: 1,
      background: { transparent: true },
    };

    const next: ExportPrefs = {
      ...current,
      ...op.export,
      background: { ...current.background, ...op.export.background },
    };

    // Mirrors `src-tauri/src/format/manifest.rs`; checked only when this op touches the background, so unrelated edits never wedge.
    if (
      op.export.background !== undefined
      && !next.background.transparent
      && !ExportBackgroundColor.isValid(next.background.color)
    ) {
      throw new OperationError("set_export: background color is required (#RRGGBB or #RRGGBBAA) when background is opaque", op);
    }

    return DocumentStateMutations.withManifest(state, { ...state.manifest, export: next });
  }

  static applySystemReplace(state: DocumentState, op: Extract<DocumentOperation, { type: "system_replace" }>): DocumentState
  {
    const artwork = SvgTreeParser.parse(op.artwork);
    OperationTargets.assertUniqueManagedIds(artwork, op);

    try {
      ParameterDefinitionValidator.validateDefinitions(op.manifest);
      ParameterBindingValidator.validatePresentHostBindings(op.manifest, artwork);
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, op, "system_replace: parameter definitions are invalid");
    }

    const normalized = BaseLayer.ensure({ manifest: op.manifest, artwork }, {
      reparentRoots: true,
    });

    return {
      ...state,
      manifest: normalized.manifest,
      artwork: normalized.artwork,
      preview: op.preview,
      references: op.references,
    };
  }
}
