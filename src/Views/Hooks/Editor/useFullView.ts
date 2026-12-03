import { useCallback, useEffect, useMemo, useState } from "react";

import type { FullViewController } from "@/Views/Models/Editor/Layout/Interfaces/FullViewController";
import { FullViewStore } from "@/Views/Models/Editor/Layout/Models/FullViewStore";

import type { FullViewInput } from "./Interfaces/FullViewInput";

export function useFullView({ drawingActive, view, showCanvas }: FullViewInput): FullViewController
{
  const [store] = useState(() => new FullViewStore());
  const available = !drawingActive;

  useEffect(() => {
    if (drawingActive || view !== "canvas") {
      store.set(false);
    }
  }, [drawingActive, store, view]);

  const toggle = useCallback((): void => {
    if (!available) {
      return;
    }

    showCanvas();
    store.set(!store.isActive());
  }, [available, showCanvas, store]);

  return useMemo(() => ({ store, available, toggle }), [available, store, toggle]);
}
