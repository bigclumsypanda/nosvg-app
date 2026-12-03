import type { TFunction } from "i18next";
import { useCallback, useState } from "react";

import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import type { LayerService } from "@/Domain/Layers/Models/LayerService";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { LayerNameValidationError } from "../../Models/Editor/Layers/Errors/LayerNameValidationError";
import { LayerDeleteSurvivor } from "../../Models/Editor/Layers/LayerDeleteSurvivor";
import { LayersTreeAdapter } from "../../Models/Editor/Layers/LayersTreeAdapter";

export type PackTreeMutationServices = {
  readonly coordinator: ProjectTransactionCoordinator | null;
  readonly liveFrameId: FrameId | null;
  readonly serviceOf: (frameId: string) => LayerService | null;
  readonly refusal?: string | null;
};

export function usePackTreeMutations(services: PackTreeMutationServices, t: TFunction, onCommitted: () => void)
{
  const [commandError, setCommandError] = useState<string | null>(null);

  const displayError = useCallback((error: unknown): string => {
    if (error instanceof LayerLockedError) {
      return t("layers.errors.locked");
    }

    if (error instanceof LayerNameValidationError) {
      return t("layers.errors.invalidName");
    }

    if (error instanceof Error) {
      console.warn("[nosvg] pack tree layer command failed", error);
    }

    return t("layers.errors.failed");
  }, [t]);

  const editable = useCallback((frameId: string): LayerService | null => (services.refusal === null || services.refusal === undefined ? services.serviceOf(frameId) : null), [services]);

  const bridge = useCallback((frameId: string, summary: string): void => {
    const coordinator = services.coordinator;

    if (coordinator === null || frameId === (services.liveFrameId as string | null)) {
      return;
    }

    coordinator.noteFrameCommit(frameId as FrameId, summary);
  }, [services.coordinator, services.liveFrameId]);

  const renameLayer = useCallback((frameId: string, layerId: string, name: string): boolean => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return false;
    }

    const nextName = name.trim();

    if (nextName.length === 0 || nextName.length > 256) {
      setCommandError(displayError(new LayerNameValidationError()));

      return false;
    }

    try {
      service.renameLayer(layerId, nextName);
    } catch (error) {
      setCommandError(displayError(error));

      return false;
    }

    setCommandError(null);
    bridge(frameId, "Rename layer");
    onCommitted();

    return true;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const toggleVisibility = useCallback((frameId: string, layerId: string, visible: boolean): void => {
    const service = services.serviceOf(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return;
    }

    try {
      service.setVisibility(layerId, !visible);
    } catch (error) {
      setCommandError(displayError(error));

      return;
    }

    setCommandError(null);
    bridge(frameId, "Toggle layer visibility");
    onCommitted();
  }, [bridge, displayError, onCommitted, services, t]);

  const toggleLock = useCallback((frameId: string, layerId: string, locked: boolean): void => {
    const service = services.serviceOf(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return;
    }

    try {
      service.setLocked(layerId, !locked);
    } catch (error) {
      setCommandError(displayError(error));

      return;
    }

    setCommandError(null);
    bridge(frameId, "Toggle layer lock");
    onCommitted();
  }, [bridge, displayError, onCommitted, services, t]);

  const duplicateLayers = useCallback((frameId: string, ids: readonly string[]): readonly string[] => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return [];
    }

    const tree = service.project();
    const selection = LayersTreeAdapter.normalizeSelection(tree, ids);
    const beforeIds = new Set(tree.byId.keys());

    try {
      service.duplicateLayers(selection);
    } catch (error) {
      setCommandError(displayError(error));

      return [];
    }

    setCommandError(null);
    bridge(frameId, "Duplicate layers");
    onCommitted();

    return [...service.project().byId.keys()].filter((id) => !beforeIds.has(id));
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const addChildLayer = useCallback((frameId: string, parentLayerId: string): string | null => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return null;
    }

    const beforeIds = new Set(service.project().byId.keys());

    try {
      service.createLayer({ name: t("layers.newLayerName"), parentId: parentLayerId, index: null });
    } catch (error) {
      setCommandError(displayError(error));

      return null;
    }

    setCommandError(null);
    bridge(frameId, "Add child layer");
    onCommitted();

    return [...service.project().byId.keys()].find((id) => !beforeIds.has(id)) ?? null;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const groupLayers = useCallback((frameId: string, ids: readonly string[]): string | null => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return null;
    }

    let groupId: string | undefined;

    try {
      groupId = service.groupLayers(ids, {}).affectedIds.at(-1);
    } catch (error) {
      setCommandError(displayError(error));

      return null;
    }

    setCommandError(null);
    bridge(frameId, "Group layers");
    onCommitted();

    return groupId ?? null;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const ungroupLayer = useCallback((frameId: string, id: string): readonly string[] => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return [];
    }

    const survivors = service.project().byId.get(id)?.children.map((child) => child.id) ?? [];

    try {
      service.ungroupLayer(id);
    } catch (error) {
      setCommandError(displayError(error));

      return [];
    }

    setCommandError(null);
    bridge(frameId, "Ungroup layer");
    onCommitted();

    return survivors;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const deleteLayers = useCallback((frameId: string, ids: readonly string[]): string | null => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return null;
    }

    const tree: SemanticTree = service.project();

    const deletedNodes = LayersTreeAdapter.normalizeSelection(tree, ids)
      .map((id) => tree.byId.get(id))
      .filter((node): node is NonNullable<typeof node> => node !== undefined);

    const survivor = LayerDeleteSurvivor.choose(tree, deletedNodes);

    try {
      service.deleteLayers(ids);
    } catch (error) {
      setCommandError(displayError(error));

      return null;
    }

    setCommandError(null);
    bridge(frameId, "Delete layers");
    onCommitted();

    return survivor;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  const moveLayers = useCallback((frameId: string, layerIds: readonly string[], parentLayerId: string | null, documentIndex: number): boolean => {
    const service = editable(frameId);

    if (service === null) {
      setCommandError(services.refusal ?? t("layers.errors.failed"));

      return false;
    }

    const check = LayersTreeAdapter.canDrop(service.project(), layerIds, parentLayerId);

    if (!check.allowed) {
      setCommandError(t(`layers.errors.drop.${check.reason ?? "failed"}`));

      return false;
    }

    try {
      service.reparentLayers(layerIds, parentLayerId, documentIndex);
    } catch (error) {
      setCommandError(displayError(error));

      return false;
    }

    setCommandError(null);
    bridge(frameId, "Move layers");
    onCommitted();

    return true;
  }, [editable, bridge, displayError, onCommitted, services, t]);

  return {
    commandError,
    setCommandError,
    displayError,
    renameLayer,
    toggleVisibility,
    toggleLock,
    duplicateLayers,
    addChildLayer,
    groupLayers,
    ungroupLayer,
    deleteLayers,
    moveLayers,
  };
}
