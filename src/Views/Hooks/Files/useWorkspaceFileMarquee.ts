import { VanillaSelectionArea } from "@viselect/react";
import { useEffect, useRef } from "react";

export function useWorkspaceFileMarquee(grid: HTMLElement | null, selected: () => readonly string[], select: (ids: readonly string[]) => void): void
{
  const callbacks = useRef({ selected, select });
  callbacks.current = { selected, select };

  useEffect(() => {
    const element = grid;

    if (element === null) {
      return;
    }

    const area = new VanillaSelectionArea({
      selectables: ["[data-file-id]"],
      startAreas: [element],
      boundaries: [element],
      selectionAreaClass: "nosvg-selection-area",
      behaviour: { startThreshold: 6, overlap: "keep" },
      features: { singleTap: { allow: false }, touch: false, range: false, deselectOnBlur: false },
    });

    let base: readonly string[] = [];

    area.on("beforestart", ({ event }) => event instanceof MouseEvent && event.button === 0);

    area.on("start", ({ event, selection }) => {
      const adding = event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey);

      selection.clearSelection(true, true);
      base = adding ? callbacks.current.selected() : [];
    });

    area.on("move", ({ store }) => {
      const touched = store.selected.flatMap((tile) => tile.getAttribute("data-file-id") ?? []);

      callbacks.current.select([...new Set([...base, ...touched])]);
    });

    const swallow = (event: MouseEvent): void => {
      event.stopPropagation();
      event.preventDefault();
    };

    area.on("stop", () => {
      element.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => element.removeEventListener("click", swallow, { capture: true }));
    });

    return () => {
      element.removeEventListener("click", swallow, { capture: true });
      area.destroy();
    };
  }, [grid]);
}
