import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import { TEXT_RUN_ATTRIBUTE_NAMES, TEXT_RUN_EDITABLE_FIELDS, TEXT_RUN_METRIC_FIELDS } from "../Config/TextRunAttributes";
import type { AddressableTextRun } from "../Interfaces/AddressableTextRun";
import type { TextLayoutEdit } from "../Interfaces/TextLayoutEdit";
import type { TextRunEdit } from "../Interfaces/TextRunEdit";
import type { TextRunEditRequest } from "../Interfaces/TextRunEditRequest";
import { TextBlockLayout } from "./TextBlockLayout";
import { TextBlockReader } from "./TextBlockReader";
import { TextFontResolver } from "./TextFontResolver";
import { TextPresentation } from "./TextPresentation";
import { TextRunIdStamper } from "./TextRunIdStamper";
import { TextRunLocator } from "./TextRunLocator";

export class TextRunEditor
{
  static operations(request: TextRunEditRequest): readonly DocumentOperation[]
  {
    const addressable = TextRunEditor.addressable(request);

    if (addressable === null) {
      return [];
    }

    const { targetId } = addressable;
    const realignedX = TextRunEditor.realignedAnchorX(request);
    const changes = TextRunEditor.needsLayout(request, realignedX) ? TextRunEditor.layoutChanges(request, targetId) : TextRunEditor.attributeChanges(request, targetId, realignedX);

    if (changes.length === 0) {
      return [];
    }

    return [...addressable.operations, ...changes];
  }

  private static needsLayout(request: TextRunEditRequest, realignedX: number | null): boolean
  {
    const { run, edit } = request;
    const isBox = run.width !== undefined;
    const contentChanged = edit.content !== undefined && edit.content !== run.content;
    const alignChanged = edit.align !== undefined && edit.align !== run.align;
    const widthChanged = edit.width !== undefined && edit.width !== (run.width ?? null);
    const metricsChanged = TEXT_RUN_METRIC_FIELDS.some((field) => edit[field] !== undefined && edit[field] !== run[field]);
    const multiLine = run.content.includes("\n") || edit.content?.includes("\n") === true;

    if (widthChanged) {
      return true;
    }

    if (alignChanged && (isBox || edit.align === "justify" || realignedX === null)) {
      return true;
    }

    if (isBox && (contentChanged || metricsChanged)) {
      return true;
    }

    return contentChanged && (multiLine || TextRunEditor.isFormatted(request));
  }

  private static isFormatted(request: TextRunEditRequest): boolean
  {
    const chain = TextRunLocator.chainsWithin(request.artwork, request.layerId)[request.run.index];

    if (chain === undefined) {
      return false;
    }

    return TextBlockReader.read(chain, TextFontResolver.resolve(chain).size).lines.some((line) => line.spans !== undefined);
  }

  private static attributeChanges(request: TextRunEditRequest, targetId: string, realignedX: number | null): readonly DocumentOperation[]
  {
    const { artwork, layerId, run, edit } = request;
    const text = TextRunLocator.chainsWithin(artwork, layerId)[run.index]?.at(-1);
    const changes: DocumentOperation[] = [];

    if (edit.content !== undefined && edit.content !== run.content) {
      changes.push({ type: "set_text", targetId, text: edit.content });
    }

    if (text === undefined) {
      return changes;
    }

    const edited = TextRunEditor.withAttributes(text, edit, realignedX);

    return [...changes, ...TextRunEditor.attributeDiff(text.attrs, edited.attrs, targetId)];
  }

  private static attributeDiff(before: SvgElement["attrs"], after: SvgElement["attrs"], targetId: string): readonly DocumentOperation[]
  {
    const previous = new Map(before);
    const next = new Map(after);
    const names = [...new Set([...next.keys(), ...previous.keys()])].filter((name) => name !== "id" && previous.get(name) !== next.get(name));

    return names.map((name) => ({ type: "set_property", targetId, attribute: name, value: next.get(name) ?? null }));
  }

  private static realignedAnchorX(request: TextRunEditRequest): number | null
  {
    const { artwork, layerId, run, edit, measurer } = request;
    const chain = TextRunLocator.chainsWithin(artwork, layerId)[run.index];

    if (chain === undefined || edit.align === undefined || edit.align === run.align || edit.align === "justify") {
      return null;
    }

    return TextBlockLayout.realignedAnchorX(chain, edit.align, measurer);
  }

  private static coordinate(value: number): string
  {
    return String(Number(value.toFixed(TEXT_BOX_DEFAULTS.precision)));
  }

  private static layoutChanges(request: TextRunEditRequest, targetId: string): readonly DocumentOperation[]
  {
    const { artwork, layerId, run, edit, measurer } = request;
    const chain = TextRunLocator.chainsWithin(artwork, layerId)[run.index];
    const text = chain?.at(-1);

    if (chain === undefined || text === undefined) {
      return [];
    }

    const edited = TextRunEditor.withAttributes({ ...text, attrs: TextPresentation.assign(text.attrs, "id", targetId) }, edit, null);

    const laid = TextBlockLayout.relayout({
      chain: [...chain.slice(0, -1), edited],
      previousFont: TextFontResolver.resolve(chain),
      edit: TextRunEditor.layoutEdit(edit),
      measurer,
    });

    if (laid === null) {
      return [];
    }

    return [{ type: "replace_subtree", targetId, subtreeXml: SvgSerializer.toXml(laid) }];
  }

  private static withAttributes(text: SvgElement, edit: TextRunEdit, realignedX: number | null): SvgElement
  {
    let attrs = text.attrs;

    for (const field of TEXT_RUN_EDITABLE_FIELDS) {
      const value = edit[field];

      if (value !== undefined) {
        attrs = TextPresentation.assign(attrs, TEXT_RUN_ATTRIBUTE_NAMES[field], value);
      }
    }

    if (edit.align !== undefined && realignedX !== null) {
      attrs = TextPresentation.assign(attrs, "text-anchor", edit.align);
      attrs = TextPresentation.assign(attrs, "x", TextRunEditor.coordinate(realignedX));
    }

    return { ...text, attrs };
  }

  private static layoutEdit(edit: TextRunEdit): TextLayoutEdit
  {
    const { content, align, width } = edit;

    return {
      ...(content === undefined ? {} : { content }),
      ...(align === undefined ? {} : { align }),
      ...(width === undefined ? {} : { width }),
    };
  }

  private static addressable(request: TextRunEditRequest): AddressableTextRun | null
  {
    const { artwork, layerId, run } = request;

    if (run.id !== undefined) {
      return { targetId: run.id, operations: [] };
    }

    const resolved = SvgNavigation.resolveTarget(artwork, layerId);

    if (resolved === undefined) {
      return null;
    }

    const stamped = TextRunIdStamper.stamp(artwork, resolved.node);

    if (stamped === null) {
      return null;
    }

    const targetId = TextRunLocator.inElement(stamped).at(run.index)?.id;

    if (targetId === undefined) {
      return null;
    }

    return {
      targetId,
      operations: [{ type: "replace_subtree", targetId: layerId, subtreeXml: SvgSerializer.toXml(stamped) }],
    };
  }
}
