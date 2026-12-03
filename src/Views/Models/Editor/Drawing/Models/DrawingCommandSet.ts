import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import { EditBooleans } from "@/Domain/Editing/Models/EditBooleans";
import { EditCombine } from "@/Domain/Editing/Models/EditCombine";
import { EditGrouping } from "@/Domain/Editing/Models/EditGrouping";
import { EditMatrices } from "@/Domain/Editing/Models/EditMatrices";
import { EditPaintOperations } from "@/Domain/Editing/Models/EditPaintOperations";
import { EditPathConversion } from "@/Domain/Editing/Models/EditPathConversion";
import { EditRearrange } from "@/Domain/Editing/Models/EditRearrange";
import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import { EditTransforms } from "@/Domain/Editing/Models/EditTransforms";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import { PathNodeEditing } from "@/Domain/Editing/Models/PathNodeEditing";
import { PathNodeRemoval } from "@/Domain/Editing/Models/PathNodeRemoval";
import { PathNodeTopology } from "@/Domain/Editing/Models/PathNodeTopology";
import { PathSimplifier } from "@/Domain/Editing/Models/PathSimplifier";
import type { DropPlacement } from "@/Domain/Editing/Types/DropPlacement";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawingCommandDependencies } from "../Interfaces/DrawingCommandDependencies";
import type { DrawingCommands } from "../Interfaces/DrawingCommands";
import type { DrawingNodeCommands } from "../Interfaces/DrawingNodeCommands";
import { DrawingClipboard } from "./DrawingClipboard";

export class DrawingCommandSet
{
  readonly commands: DrawingCommands;
  readonly nodes: DrawingNodeCommands;
  private readonly dependencies: DrawingCommandDependencies;
  private readonly clipboard = new DrawingClipboard();

  constructor(dependencies: DrawingCommandDependencies)
  {
    this.dependencies = dependencies;
    this.commands = this.buildCommands();
    this.nodes = this.buildNodeCommands();
  }

  static nodeTarget(session: LayerEditSession, selection: readonly string[]): string | null
  {
    return selection.find((key) => EditPathConversion.contoursOf(session.root, key).length > 0) ?? null;
  }

  private buildCommands(): DrawingCommands
  {
    const ids = (session: LayerEditSession) => ({ ids: session.ids, nextKey: session.nextKey, base: session.base });

    return {
      selectAll: () => this.withSession((session) => this.dependencies.setSelection(session.objects().filter((object) => !object.locked).map((object) => object.key))),
      duplicate: () =>
        this.edit((session, keys) => {
          const result = EditStructure.duplicate(session.root, keys, ids(session));

          return { root: result.root, select: result.keys };
        }),
      remove: () => this.edit((session, keys) => ({ root: EditStructure.remove(session.root, keys), select: [] })),
      reorder: (move) => this.edit((session, keys) => ({ root: EditStructure.reorder(session.root, keys, move) })),
      flip: (axis) => this.edit((session, keys) => ({ root: EditTransforms.flip(session.root, keys, { axis, base: session.base }) })),
      group: () =>
        this.edit((session, keys) => {
          const result = EditGrouping.group(session.root, keys, ids(session));

          return { root: result.root, select: result.key === null ? keys : [result.key] };
        }),
      ungroup: () => this.edit((session, keys) => this.ungroup(session, keys)),
      toPath: () => this.edit((session, keys) => ({ root: EditPathConversion.toPath(session.root, keys) })),
      combine: () =>
        this.edit((session, keys) => {
          const result = EditCombine.combine(session.root, keys, session.base);

          return { root: result.root, select: result.key === null ? keys : [result.key] };
        }),
      breakApart: () =>
        this.edit((session, keys) => {
          const result = EditCombine.breakApart(session.root, keys, ids(session));

          return { root: result.root, select: result.keys };
        }),
      boolean: (kind) =>
        this.edit((session, keys) => {
          const result = EditBooleans.apply(session.root, keys, { kind, ...ids(session) });

          return { root: result.root, select: result.keys };
        }),
      simplify: () => this.edit((session, keys) => ({ root: this.simplify(session, keys) })),
      align: (edge) => this.edit((session, keys) => ({ root: EditTransforms.align(session.root, keys, { edge, base: session.base, reference: this.frameRect() }) })),
      nudge: (dx, dy) => this.edit((session, keys) => ({ root: EditTransforms.apply(session.root, keys, { delta: AffineMatrix.translation({ x: dx, y: dy }), base: session.base }) })),
      setPaint: (property, value) => this.edit((session, keys) => ({ root: EditPaintOperations.set(session.root, keys, { property, value }) })),
      setVisible: (key, visible) => this.withSession((session) => this.record(session, EditStructure.setVisible(session.root, key, visible))),
      toggleLocked: (key) =>
        this.withSession((session) => {
          session.toggleLocked(key);
          this.dependencies.setSelection(this.dependencies.selection().filter((selected) => selected !== key));
          this.dependencies.changed();
        }),
      rename: (key, label) => this.withSession((session) => this.record(session, EditStructure.setLabel(session.root, key, label))),
      drop: (key, targetKey, placement) => this.withSession((session) => this.record(session, this.dropped(session, key, { targetKey, placement }))),
      copy: () => this.withSession((session) => this.clipboard.copy(session, this.dependencies.selection())),
      cut: () => {
        this.commands.copy();
        this.commands.remove();
      },
      paste: () =>
        this.withSession((session) => {
          const pasted = this.clipboard.paste(session);

          if (pasted !== null) {
            this.record(session, pasted.root);
            this.dependencies.setSelection(pasted.keys);
          }
        }),
      canPaste: () => this.clipboard.hasItems,
    };
  }

  private dropped(session: LayerEditSession, key: string, input: { readonly targetKey: string; readonly placement: DropPlacement }): SvgElement
  {
    const selection = this.dependencies.selection();
    const keys = selection.includes(key) ? EditTree.topmost(session.root, selection) : [key];
    const ordered = EditStructure.located(session.root, keys).map((entry) => EditTree.keyOf(entry.node) ?? "");
    const sequence = input.placement === "above" ? [...ordered].reverse() : ordered;

    return sequence.reduce((root, moving) => EditRearrange.drop(root, moving, { ...input, base: session.base }), session.root);
  }

  private buildNodeCommands(): DrawingNodeCommands
  {
    return {
      setType: (type) => this.editNodes((contours, refs) => PathNodeEditing.setType(contours, refs, type)),
      insert: () => this.editNodes((contours, refs) => PathNodeTopology.insertNodes(contours, refs), true),
      remove: () => this.editNodes((contours, refs) => PathNodeRemoval.removePreservingShape(contours, refs), true),
      removePlain: () => this.editNodes((contours, refs) => PathNodeTopology.deleteNodes(contours, refs), true),
      nudge: (dx, dy) => this.editNodes((contours, refs, toLocal) => PathNodeEditing.moveNodes(contours, refs, toLocal({ x: dx, y: dy }))),
      breakApart: () => this.editNodes((contours, refs) => PathNodeTopology.breakAt(contours, refs), true),
      join: () => this.editNodes((contours, refs) => PathNodeTopology.join(contours, refs), true),
      toLines: () => this.editNodes((contours, refs) => PathNodeTopology.segmentsToLines(contours, refs)),
      toCurves: () => this.editNodes((contours, refs) => PathNodeTopology.segmentsToCurves(contours, refs)),
    };
  }

  private ungroup(session: LayerEditSession, keys: readonly string[]): { readonly root: SvgElement; readonly select: readonly string[] }
  {
    let root = session.root;
    const selected: string[] = [];

    for (const key of keys) {
      const result = EditGrouping.ungroup(root, key);

      if (result === null) {
        selected.push(key);
        continue;
      }

      root = result.root;
      selected.push(...result.keys);
    }

    return { root, select: selected };
  }

  private simplify(session: LayerEditSession, keys: readonly string[]): SvgElement
  {
    let root = EditPathConversion.toPath(session.root, keys);

    for (const key of keys) {
      const contours = EditPathConversion.contoursOf(root, key);

      if (contours.length > 0) {
        root = EditPathConversion.setContours(root, key, PathSimplifier.simplify(contours));
      }
    }

    return root;
  }

  private editNodes(change: (contours: readonly PathContour[], refs: readonly PathNodeRef[], toLocal: (offset: Point) => Point) => readonly PathContour[], clearsSelection = false): void
  {
    this.withSession((session) => {
      const key = DrawingCommandSet.nodeTarget(session, this.dependencies.selection());
      const refs = this.dependencies.nodeSelection();
      const located = key === null ? undefined : EditTree.locate(session.root, key);

      if (key === null || located === undefined || refs.length === 0) {
        return;
      }

      const toFrame = EditMatrices.elementToFrame(session.root, located.path, session.base);
      const inverse = AffineMatrix.invert({ ...toFrame, e: 0, f: 0 });
      const toLocal = (offset: Point): Point => AffineMatrix.transformPoint(inverse, offset);
      const contours = change(EditPathConversion.contoursOf(session.root, key), refs, toLocal);
      this.record(session, EditPathConversion.setContours(session.root, key, contours));

      if (clearsSelection) {
        this.dependencies.setNodeSelection([]);
      }
    });
  }

  private edit(change: (session: LayerEditSession, keys: readonly string[]) => { readonly root: SvgElement; readonly select?: readonly string[] }): void
  {
    this.withSession((session) => {
      const keys = EditTree.topmost(session.root, this.dependencies.selection());

      if (keys.length === 0) {
        return;
      }

      const result = change(session, keys);
      this.record(session, result.root);

      if (result.select !== undefined) {
        this.dependencies.setSelection(result.select);
      }
    });
  }

  private record(session: LayerEditSession, root: SvgElement): void
  {
    if (session.apply(() => root)) {
      this.dependencies.changed();
    }
  }

  private withSession(run: (session: LayerEditSession) => void): void
  {
    const session = this.dependencies.session();

    if (session !== null) {
      run(session);
    }
  }

  private frameRect(): Rect
  {
    const { minX, minY, width, height } = this.dependencies.viewBox();

    return { x: minX, y: minY, width, height };
  }
}
