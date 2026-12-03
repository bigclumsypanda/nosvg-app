import { useCallback, useEffect, useRef, useState } from "react";
import type { TreeApi } from "react-arborist";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

import type { LayerTreeItem } from "../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import { LayersTreeAdapter } from "../../Models/Editor/Layers/LayersTreeAdapter";

export interface LayersTreeExpansion
{
  readonly expandedIds: readonly string[];
  readonly keepExpanded: boolean;
  readonly treePreferenceLoaded: boolean;
  readonly persistTreePreference: (nextExpandedIds: readonly string[], nextKeepExpanded: boolean) => void;
  readonly handleToggle: (id: string) => void;
  readonly handleOpenAll: () => void;
  readonly handleCloseAll: () => void;
  readonly handleKeepExpanded: () => void;
  readonly revealSelection: (id: string) => void;
}

export interface LayersTreeExpansionOptions
{
  readonly initialExpandedIds: readonly string[];
  readonly ancestorOf: (id: string) => readonly string[];
}

export function useLayersTreeExpansion(
  treeRef: React.RefObject<TreeApi<LayerTreeItem> | undefined>,
  preferences: PreferencesService | null,
  expandableIds: readonly string[],
  options: LayersTreeExpansionOptions,
  treeItemSignature: string,
): LayersTreeExpansion
{
  const [expandedIds, setExpandedIds] = useState<readonly string[]>(options.initialExpandedIds);
  const [keepExpanded, setKeepExpanded] = useState(false);
  const [treePreferenceLoaded, setTreePreferenceLoaded] = useState(preferences === null);
  const expandedIdsRef = useRef<readonly string[]>([]);
  const preferenceInteractionRef = useRef(false);
  const lastTreeItemsRef = useRef<string | null>(null);
  const initialExpandedRef = useRef(options.initialExpandedIds);
  const ancestorOfRef = useRef(options.ancestorOf);
  ancestorOfRef.current = options.ancestorOf;
  expandedIdsRef.current = expandedIds;

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    let disposed = false;

    void preferences
      .getLayerTree()
      .then((storedValue) => {
        if (disposed) {
          return;
        }

        if (preferenceInteractionRef.current) {
          setTreePreferenceLoaded(true);

          return;
        }

        const merged = [...(storedValue?.expandedIds ?? [])];

        for (const id of initialExpandedRef.current) {
          if (!merged.includes(id)) {
            merged.push(id);
          }
        }

        setExpandedIds(merged);
        setKeepExpanded(storedValue?.keepExpanded ?? false);
        setTreePreferenceLoaded(true);
      })
      .catch(() => {
        if (!disposed) {
          setTreePreferenceLoaded(true);
        }
      });

    return () => {
      disposed = true;
    };
  }, [preferences]);

  const persistTreePreference = useCallback((nextExpandedIds: readonly string[], nextKeepExpanded: boolean): void => {
    if (preferences === null) {
      return;
    }

    void preferences
      .setLayerTree({ expandedIds: nextExpandedIds, keepExpanded: nextKeepExpanded })
      .catch(() => undefined);
  }, [preferences]);

  const handleToggle = useCallback((id: string): void => {
    const tree = treeRef.current;

    if (tree === undefined || tree === null) {
      return;
    }

    preferenceInteractionRef.current = true;
    const isNowOpen = tree.isOpen(id);
    const nextExpandedIds = new Set(expandedIdsRef.current);

    if (isNowOpen) {
      nextExpandedIds.add(id);
    } else {
      nextExpandedIds.delete(id);
    }

    const next = [...nextExpandedIds];
    expandedIdsRef.current = next;

    if (!isNowOpen && keepExpanded) {
      setKeepExpanded(false);
      setExpandedIds(next);
      persistTreePreference(next, false);

      return;
    }

    setExpandedIds(next);
    persistTreePreference(next, keepExpanded);
  }, [keepExpanded, persistTreePreference, treeRef]);

  const handleOpenAll = useCallback((): void => {
    const tree = treeRef.current;
    preferenceInteractionRef.current = true;

    if (tree !== undefined) {
      for (const id of expandableIds) {
        tree.open(id, false);
      }

      tree.redrawList();
    }

    expandedIdsRef.current = expandableIds;
    setExpandedIds(expandableIds);
    persistTreePreference(expandableIds, keepExpanded);
  }, [expandableIds, keepExpanded, persistTreePreference, treeRef]);

  const handleCloseAll = useCallback((): void => {
    preferenceInteractionRef.current = true;
    treeRef.current?.closeAll();
    expandedIdsRef.current = [];
    setExpandedIds([]);
    setKeepExpanded(false);
    persistTreePreference([], false);
  }, [persistTreePreference, treeRef]);

  const handleKeepExpanded = useCallback((): void => {
    preferenceInteractionRef.current = true;
    const nextKeepExpanded = !keepExpanded;
    const nextExpandedIds = nextKeepExpanded ? expandableIds : expandedIds;

    if (nextKeepExpanded) {
      const tree = treeRef.current;

      if (tree !== undefined) {
        for (const id of expandableIds) {
          tree.open(id, false);
        }

        tree.redrawList();
      }
    }

    expandedIdsRef.current = nextExpandedIds;
    setKeepExpanded(nextKeepExpanded);
    setExpandedIds(nextExpandedIds);
    persistTreePreference(nextExpandedIds, nextKeepExpanded);
  }, [expandedIds, expandableIds, keepExpanded, persistTreePreference, treeRef]);

  const revealSelection = useCallback((id: string): void => {
    const tree = treeRef.current;

    if (tree === undefined || tree === null) {
      return;
    }

    const ancestorIds = ancestorOfRef.current(id);

    if (!keepExpanded && ancestorIds.length > 0) {
      const nextExpandedIds = [...new Set([...expandedIds, ...ancestorIds])];

      if (!LayersTreeAdapter.sameIds(nextExpandedIds, expandedIds)) {
        expandedIdsRef.current = nextExpandedIds;
        setExpandedIds(nextExpandedIds);
        persistTreePreference(nextExpandedIds, false);
      }
    }

    tree.openParents(id);
    tree.scrollTo(id, "center").catch(() => undefined);
  }, [expandedIds, keepExpanded, persistTreePreference, treeRef]);

  useEffect(() => {
    const tree = treeRef.current;

    if (tree === undefined || tree === null || !treePreferenceLoaded) {
      return;
    }

    if (preferenceInteractionRef.current && !LayersTreeAdapter.sameIds(expandedIdsRef.current, expandedIds)) {
      return;
    }

    if (keepExpanded) {
      tree.openAll();

      return;
    }

    for (const id of expandableIds) {
      if (expandedIds.includes(id)) {
        tree.open(id, false);
      } else {
        tree.close(id, false);
      }
    }
  }, [expandedIds, expandableIds, keepExpanded, treePreferenceLoaded, treeRef]);

  useEffect(() => {
    if (!keepExpanded || expandableIds.length === 0) {
      return;
    }

    setExpandedIds((current) => (LayersTreeAdapter.sameIds(current, expandableIds) ? current : expandableIds));
  }, [expandableIds, keepExpanded]);

  useEffect(() => {
    if (lastTreeItemsRef.current === treeItemSignature) {
      return;
    }

    lastTreeItemsRef.current = treeItemSignature;

    if (keepExpanded) {
      persistTreePreference(expandableIds, true);
    }
  }, [expandableIds, keepExpanded, persistTreePreference, treeItemSignature]);

  return {
    expandedIds,
    keepExpanded,
    treePreferenceLoaded,
    persistTreePreference,
    handleToggle,
    handleOpenAll,
    handleCloseAll,
    handleKeepExpanded,
    revealSelection,
  };
}
