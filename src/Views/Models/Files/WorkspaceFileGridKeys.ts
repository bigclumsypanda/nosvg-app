import type { KeyboardEvent } from "react";

import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export class WorkspaceFileGridKeys
{
  static move(event: KeyboardEvent<HTMLElement>, files: readonly WorkspaceFile[], current: WorkspaceFile | null): WorkspaceFile | null
  {
    const steps: Readonly<Record<string, number>> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -WorkspaceFileGridKeys.columns(event.currentTarget),
      ArrowDown: WorkspaceFileGridKeys.columns(event.currentTarget),
    };

    const step = steps[event.key];

    if (step === undefined || files.length === 0) {
      return null;
    }

    if (current === null) {
      return files[0] ?? null;
    }

    const index = files.findIndex((file) => file.id === current.id);
    const target = Math.min(Math.max(index + step, 0), files.length - 1);

    return files[target] ?? null;
  }

  private static columns(grid: HTMLElement): number
  {
    const tiles = [...grid.querySelectorAll<HTMLElement>("[data-file-id]")];
    const top = tiles[0]?.offsetTop;

    return Math.max(1, tiles.filter((tile) => tile.offsetTop === top).length);
  }
}
