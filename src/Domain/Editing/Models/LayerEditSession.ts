import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { EditObject } from "../Interfaces/EditObject";
import type { LayerEditSessionInput } from "../Interfaces/LayerEditSessionInput";
import { EditHistory } from "./EditHistory";
import { EditIdAllocator } from "./EditIdAllocator";
import { EditTree } from "./EditTree";

export class LayerEditSession
{
  readonly layerId: string;
  readonly isNewLayer: boolean;
  readonly base: Matrix2D;
  readonly ids: EditIdAllocator;
  private readonly history: EditHistory<SvgElement>;
  private previewRoot: SvgElement | null = null;
  private readonly lockedKeys = new Set<string>();
  private keyCounter = 0;
  private committedRoot: SvgElement;
  private revisionValue = 0;

  constructor(input: LayerEditSessionInput)
  {
    this.layerId = input.layerId;
    this.isNewLayer = input.isNewLayer;
    this.base = input.base;
    this.ids = new EditIdAllocator(input.takenIds);
    this.ids.reserve(ElementIdCollector.collectElementIds(input.root));
    const root = EditTree.annotate(input.root, this.nextKey);
    this.history = new EditHistory(root);
    this.committedRoot = root;
  }

  get root(): SvgElement
  {
    return this.previewRoot ?? this.history.current;
  }

  get revision(): number
  {
    return this.revisionValue;
  }

  get isDirty(): boolean
  {
    return this.history.current !== this.committedRoot;
  }

  get canUndo(): boolean
  {
    return this.history.canUndo;
  }

  get canRedo(): boolean
  {
    return this.history.canRedo;
  }

  get locked(): ReadonlySet<string>
  {
    return this.lockedKeys;
  }

  readonly nextKey = (): string => {
    this.keyCounter += 1;

    return `k${this.keyCounter}`;
  };

  apply(change: (root: SvgElement) => SvgElement): boolean
  {
    this.previewRoot = null;
    const next = change(this.history.current);

    if (next === this.history.current) {
      return false;
    }

    this.history.push(next);
    this.bump();

    return true;
  }

  preview(root: SvgElement): void
  {
    this.previewRoot = root;
    this.bump();
  }

  endPreview(commit: boolean): void
  {
    const previewed = this.previewRoot;
    this.previewRoot = null;

    if (commit && previewed !== null && previewed !== this.history.current) {
      this.history.push(previewed);
    }

    this.bump();
  }

  undo(): boolean
  {
    return this.step(this.history.undo());
  }

  redo(): boolean
  {
    return this.step(this.history.redo());
  }

  toggleLocked(key: string): void
  {
    if (this.lockedKeys.has(key)) {
      this.lockedKeys.delete(key);
    } else {
      this.lockedKeys.add(key);
    }

    this.bump();
  }

  objects(): readonly EditObject[]
  {
    return EditTree.objects(this.root, this.lockedKeys);
  }

  output(): SvgElement
  {
    return EditTree.strip(this.history.current);
  }

  markCommitted(): void
  {
    this.committedRoot = this.history.current;
  }

  private step(snapshot: SvgElement | null): boolean
  {
    if (snapshot === null) {
      return false;
    }

    this.previewRoot = null;
    this.bump();

    return true;
  }

  private bump(): void
  {
    this.revisionValue += 1;
  }
}
