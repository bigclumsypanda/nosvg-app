import type { CanvasPrefs } from "@/Domain/Document/Interfaces/CanvasPrefs";
import type { ExportPrefs } from "@/Domain/Document/Interfaces/ExportPrefs";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

export type DocumentOperation =
  | {
    readonly type: "add_subtree";
    readonly parentId: string | null;
    readonly index: number | null;
    readonly subtreeXml: string;
  }
  | { readonly type: "replace_subtree"; readonly targetId: string; readonly subtreeXml: string }
  | { readonly type: "delete_subtree"; readonly targetId: string }
  | {
    readonly type: "duplicate_layer";
    readonly sourceId: string;
    readonly newId: string;
    readonly index?: number | null;
  }
  | { readonly type: "rename_layer"; readonly layerId: string; readonly name: string }
  | {
    readonly type: "set_layer_metadata";
    readonly layerId: string;
    readonly description?: string | null;
    readonly tags?: readonly string[];
    readonly flags?: Readonly<Record<string, string>> | null;
  }
  | {
    readonly type: "set_layer_sorting";
    readonly layerId: string;
    readonly sortingLayer?: string | null;
    readonly sortingOrder?: number | null;
  }
  | { readonly type: "set_visibility"; readonly targetId: string; readonly visible: boolean }
  | { readonly type: "set_locked"; readonly layerId: string; readonly locked: boolean }
  | {
    readonly type: "reorder";
    readonly targetId: string;
    readonly parentId: string;
    readonly index: number;
  }
  | {
    readonly type: "reparent";
    readonly targetId: string;
    readonly newParentId: string | null;
    readonly index: number | null;
  }
  | {
    readonly type: "group";
    readonly childIds: readonly string[];
    readonly groupId: string;
    readonly groupName: string;
  }
  | { readonly type: "ungroup"; readonly groupId: string }
  | {
    readonly type: "set_parameter";
    readonly layerId: string;
    readonly parameterId: string;
    readonly value: unknown;
  }
  | {
    readonly type: "set_parameter_definitions";
    readonly layerId: string;
    readonly parameters: readonly ParameterDef[];
  }
  | {
    readonly type: "remove_parameter_definition";
    readonly layerId: string;
    readonly parameterId: string;
  }
  | {
    readonly type: "set_property";
    readonly targetId: string;
    readonly attribute: string;
    readonly value: string | null;
  }
  | { readonly type: "set_text"; readonly targetId: string; readonly text: string }
  | { readonly type: "set_transform"; readonly targetId: string; readonly transform: string }
  | { readonly type: "set_canvas"; readonly canvas: Partial<CanvasPrefs> }
  | {
    readonly type: "set_export";
    readonly export: {
      readonly scale?: number;
      readonly background?: Partial<ExportPrefs["background"]>;
    };
  }
  | { readonly type: "set_document_name"; readonly name: string }
  | {
    readonly type: "system_replace";
    readonly manifest: NoSvgManifest;
    readonly artwork: string;
    readonly preview: Uint8Array | null;
    readonly references: Readonly<Record<string, Uint8Array>>;
  };
