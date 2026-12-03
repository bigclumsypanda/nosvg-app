import { EDIT_HISTORY_LIMIT } from "../Config/EditingConfig";

export class EditHistory<TSnapshot>
{
  private snapshots: TSnapshot[];
  private cursor = 0;

  constructor(initial: TSnapshot)
  {
    this.snapshots = [initial];
  }

  get current(): TSnapshot
  {
    return this.snapshots[this.cursor] as TSnapshot;
  }

  get canUndo(): boolean
  {
    return this.cursor > 0;
  }

  get canRedo(): boolean
  {
    return this.cursor < this.snapshots.length - 1;
  }

  push(snapshot: TSnapshot): void
  {
    this.snapshots = [...this.snapshots.slice(0, this.cursor + 1), snapshot];

    if (this.snapshots.length > EDIT_HISTORY_LIMIT) {
      this.snapshots = this.snapshots.slice(this.snapshots.length - EDIT_HISTORY_LIMIT);
    }

    this.cursor = this.snapshots.length - 1;
  }

  undo(): TSnapshot | null
  {
    if (!this.canUndo) {
      return null;
    }

    this.cursor -= 1;

    return this.current;
  }

  redo(): TSnapshot | null
  {
    if (!this.canRedo) {
      return null;
    }

    this.cursor += 1;

    return this.current;
  }
}
