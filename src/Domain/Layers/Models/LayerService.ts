import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";
import type { CommitResult } from "@/Domain/Transactions/Engine/Interfaces/CommitResult";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { BASE_LAYER_ID } from "../Config/LayerDefaults";
import type { CreateLayerInput } from "../Interfaces/CreateLayerInput";
import type { LayerOperationOptions } from "../Interfaces/LayerOperationOptions";
import type { LayerService as LayerServiceContract } from "../Interfaces/LayerService";
import type { LayerSubmitOptions } from "../Interfaces/LayerSubmitOptions";
import type { SemanticTree } from "../Interfaces/SemanticTree";
import { LayerIdFactory } from "./LayerIdFactory";
import { LayerLockedError } from "./LayerLockedError";
import { ReparentPlanner } from "./ReparentPlanner";
import { SemanticTreeProjector } from "./SemanticTreeProjector";
import { SemanticVisibility } from "./SemanticVisibility";

export class LayerService implements LayerServiceContract
{
  private readonly engine: TransactionEngine;

  constructor(engine: TransactionEngine)
  {
    this.engine = engine;
  }

  project(): SemanticTree
  {
    return SemanticTreeProjector.project(this.state());
  }

  createLayer(input: CreateLayerInput, options?: LayerSubmitOptions): CommitResult
  {
    const { artwork, manifest } = this.state();
    const parentId = input.parentId ?? BASE_LAYER_ID;

    if (parentId !== null) {
      this.assertLayerExists(parentId, "createLayer");
    }

    const id = input.id ?? this.freshId(LayerIdFactory.slug(input.name));

    if (!SvgNavigation.isManagedId(id)) {
      throw new Error(`createLayer: id '${id}' is not a valid managed id`);
    }

    if (manifest.layers[id] !== undefined || SvgNavigation.resolveTarget(artwork, id) !== undefined) {
      throw new Error(`createLayer: id '${id}' already exists`);
    }

    let subtreeXml: string;

    if (input.subtreeXml !== undefined) {
      subtreeXml = SvgSerializer.toXml(LayerIdFactory.forceRootManagedId(SvgTreeParser.parseFragment(input.subtreeXml), id));
    } else {
      subtreeXml = `<g data-nosvg-id="${id}" id="${id}"></g>`;
    }

    const operations: DocumentOperation[] = [
      { type: "add_subtree", parentId, index: input.index ?? null, subtreeXml },
      { type: "rename_layer", layerId: id, name: input.name },
    ];

    if (input.description !== undefined || input.tags !== undefined) {
      operations.push({
        type: "set_layer_metadata",
        layerId: id,
        description: input.description,
        tags: input.tags,
      });
    }

    if (input.parameters !== undefined) {
      operations.push({
        type: "set_parameter_definitions",
        layerId: id,
        parameters: input.parameters,
      });
    }

    return this.submit(operations, options);
  }

  deleteLayers(ids: readonly string[], options?: LayerSubmitOptions): CommitResult
  {
    const normalized = this.normalizeSelection(ids);

    if (normalized.length === 0) {
      throw new Error("deleteLayers: no deletable layers after selection normalization");
    }

    for (const id of normalized) {
      this.assertLayerExists(id, "deleteLayers");
      this.assertUnlocked(id, options);
      this.assertSubtreeUnlocked(id, options);
    }

    return this.submit(normalized.map((targetId) => ({ type: "delete_subtree", targetId })), options);
  }

  duplicateLayers(ids: readonly string[], options?: LayerSubmitOptions): CommitResult
  {
    const normalized = this.normalizeSelection(ids);

    if (normalized.length === 0) {
      throw new Error("duplicateLayers: no duplicable layers after selection normalization");
    }

    const { manifest } = this.state();

    for (const id of normalized) {
      this.assertLayerExists(id, "duplicateLayers");
      this.assertUnlocked(id, options);
      this.assertSubtreeUnlocked(id, options);
    }

    const taken = new Set<string>([
      ...ElementIdCollector.collectManagedIds(this.state().artwork.root),
      ...Object.keys(manifest.layers),
    ]);

    const operations: DocumentOperation[] = [];

    for (const id of normalized) {
      let newId = `${id}-copy`;
      let counter = 1;

      while (taken.has(newId) || !SvgNavigation.isManagedId(newId)) {
        counter += 1;
        newId = `${id}-copy-${counter}`;
      }

      taken.add(newId);
      operations.push({ type: "duplicate_layer", sourceId: id, newId });

      operations.push({
        type: "rename_layer",
        layerId: newId,
        name: LayerIdFactory.truncateName(`Copy of ${manifest.layers[id]?.name ?? id}`),
      });

      const source = manifest.layers[id];

      if (source?.description !== undefined || source?.tags !== undefined) {
        operations.push({
          type: "set_layer_metadata",
          layerId: newId,
          description: source.description,
          tags: source.tags,
        });
      }
    }

    return this.submit(operations, options);
  }

  renameLayer(id: string, name: string, options?: LayerSubmitOptions): CommitResult
  {
    this.assertLayerExists(id, "renameLayer");

    return this.submit([{ type: "rename_layer", layerId: id, name }], options);
  }

  reparentLayers(ids: readonly string[], newParentId: string | null, index?: number | null, options?: LayerSubmitOptions): CommitResult
  {
    const current: DocumentState = {
      ...this.state(),
      revision: this.engine.revision,
      preview: this.engine.preview,
      references: this.engine.references,
    };

    const operations = ReparentPlanner.plan(ids, newParentId, index, options, current);

    return this.submit(operations, options);
  }

  groupLayers(ids: readonly string[], input: { groupId?: string; groupName?: string }, options?: LayerSubmitOptions): CommitResult
  {
    const normalized = this.normalizeSelection(ids);

    if (normalized.length === 0) {
      throw new Error("groupLayers: no groupable layers after selection normalization");
    }

    for (const id of normalized) {
      this.assertLayerExists(id, "groupLayers");
      this.assertUnlocked(id, options);
      this.assertSubtreeUnlocked(id, options);
    }

    const groupId = input.groupId ?? this.freshId("group");

    return this.submit([
      {
        type: "group",
        childIds: normalized,
        groupId,
        groupName: input.groupName ?? "Group",
      },
    ], options);
  }

  ungroupLayer(id: string, options?: LayerSubmitOptions): CommitResult
  {
    this.assertLayerExists(id, "ungroupLayer");
    this.assertUnlocked(id, options);
    this.assertSubtreeUnlocked(id, options);

    return this.submit([{ type: "ungroup", groupId: id }], options);
  }

  setVisibility(id: string, visible: boolean, options?: LayerSubmitOptions): CommitResult
  {
    this.assertLayerExists(id, "setVisibility");

    return this.submit([{ type: "set_visibility", targetId: id, visible }], options);
  }

  setLocked(id: string, locked: boolean, options?: LayerSubmitOptions): CommitResult
  {
    this.assertLayerExists(id, "setLocked");

    return this.submit([{ type: "set_locked", layerId: id, locked }], options);
  }

  parameterDiagnostics(layerId?: string): readonly BrokenParameterBinding[]
  {
    const diagnostics = this.engine.parameterDiagnostics();

    return layerId === undefined ? diagnostics : diagnostics.filter((diagnostic) => diagnostic.layerId === layerId);
  }

  private state(): {
    artwork: ReturnType<TransactionEngine["treeState"]>["artwork"];
    manifest: NoSvgManifest;
  }
  {
    return this.engine.treeState();
  }

  private submit(operations: DocumentOperation[], options?: LayerSubmitOptions): CommitResult
  {
    return this.engine.submit({
      source: options?.source ?? "human",
      baseRevision: this.engine.revision,
      operations,
      ...(options?.idempotencyId !== undefined ? { idempotencyId: options.idempotencyId } : {}),
      ...(options?.label !== undefined ? { label: options.label } : {}),
    });
  }

  private assertLayerExists(id: string, operation: string): void
  {
    const { artwork } = this.state();

    if (SvgNavigation.resolveTarget(artwork, id) === undefined) {
      throw new Error(`${operation}: layer '${id}' does not exist`);
    }
  }

  private assertUnlocked(id: string, options: LayerOperationOptions | undefined): void
  {
    const { manifest } = this.state();

    if (manifest.layers[id]?.locked === true && options?.bypassLock !== true) {
      throw new LayerLockedError(id);
    }
  }

  private normalizeSelection(ids: readonly string[]): string[]
  {
    const { artwork } = this.state();
    const selected = new Set(ids);

    return ids.filter((id) => {
      const resolved = SvgNavigation.resolveTarget(artwork, id);

      if (resolved === undefined) {
        return false;
      }

      const ancestors = SemanticVisibility.managedAncestorIds(artwork, resolved.path);

      return !ancestors.some((ancestor) => selected.has(ancestor));
    });
  }

  private freshId(base: string): string
  {
    return SubtreeIdDuplicator.uniqueIdInTree(this.state().artwork, base);
  }

  private assertSubtreeUnlocked(id: string, options: LayerSubmitOptions | undefined): void
  {
    if (options?.bypassLock === true) {
      return;
    }

    const { artwork, manifest } = this.state();
    const resolved = SvgNavigation.resolveTarget(artwork, id);

    if (resolved === undefined) {
      return;
    }

    for (const childId of ElementIdCollector.collectManagedIds(resolved.node)) {
      if (childId !== id && manifest.layers[childId]?.locked === true) {
        throw new LayerLockedError(childId);
      }
    }
  }
}
