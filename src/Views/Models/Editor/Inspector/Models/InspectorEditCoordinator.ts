import { TextBoxReflowPlanner } from "@/Domain/Text/Models/TextBoxReflowPlanner";
import type { CommitResult } from "@/Domain/Transactions/Engine/Interfaces/CommitResult";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { CanvasTextMeasurer } from "@/Views/Lib/Fonts/CanvasTextMeasurer";

import { INSPECTOR_EDIT_OWNER_ATTRIBUTE, INSPECTOR_PREVIEW_FALLBACK_MS } from "../Config/InspectorEditConfig";
import type { InspectorEdit } from "../Interfaces/InspectorEdit";
import type { OpenInspectorGesture } from "../Interfaces/OpenInspectorGesture";

// WebKit may skip mouseup/blur (slider released off-thumb, focusless click); one coordinator owns gestures so none dangles.
export class InspectorEditCoordinator
{
  private static readonly byEngine = new WeakMap<TransactionEngine, InspectorEditCoordinator>();

  private readonly engine: TransactionEngine;
  private open: OpenInspectorGesture | null = null;
  private scheduled: (() => void) | null = null;

  private constructor(engine: TransactionEngine)
  {
    this.engine = engine;
  }

  static for(engine: TransactionEngine): InspectorEditCoordinator
  {
    let coordinator = InspectorEditCoordinator.byEngine.get(engine);

    if (coordinator === undefined) {
      coordinator = new InspectorEditCoordinator(engine);
      InspectorEditCoordinator.byEngine.set(engine, coordinator);
    }

    return coordinator;
  }

  preview(edit: InspectorEdit): void
  {
    if (this.open !== null && this.open.ownerKey !== edit.ownerKey) {
      this.settle();
    }

    const open = this.open ?? this.begin(edit);
    open.pending = edit.operations;

    if (this.scheduled !== null) {
      return;
    }

    this.flush(open);

    this.schedule(() => {
      if (this.open === open) {
        this.flushQuietly(open);
      }
    });
  }

  commit(ownerKey: string): string | null
  {
    if (this.open === null || this.open.ownerKey !== ownerKey) {
      return null;
    }

    return this.settle();
  }

  cancel(ownerKey: string): void
  {
    const open = this.open;

    if (open === null || open.ownerKey !== ownerKey) {
      return;
    }

    this.close();

    try {
      this.engine.cancelGesture(open.gestureId);
    } catch {
    }
  }

  submit(edit: Omit<InspectorEdit, "ownerKey">): CommitResult
  {
    this.settle();

    const reflow = TextBoxReflowPlanner.followUps(this.engine.treeState(), edit.operations, CanvasTextMeasurer.instance());

    return this.engine.submit({ source: "human", baseRevision: this.engine.revision, operations: [...edit.operations, ...reflow], label: edit.label });
  }

  settle(): string | null
  {
    const open = this.open;

    if (open === null) {
      return null;
    }

    this.close();

    try {
      this.flush(open);

      if (!open.updated) {
        this.engine.cancelGesture(open.gestureId);

        return null;
      }

      this.reflowTextBoxes(open);

      this.engine.endGesture({ gestureId: open.gestureId, commit: { source: "human", label: open.label } });

      return null;
    } catch (reason) {
      this.releaseQuietly(open.gestureId);

      return reason instanceof Error && reason.message.length > 0 ? reason.message : "rejected";
    }
  }

  private reflowTextBoxes(open: OpenInspectorGesture): void
  {
    const reflow = TextBoxReflowPlanner.followUps(this.engine.treeState(), open.sent, CanvasTextMeasurer.instance());

    for (const operation of reflow) {
      this.engine.gestureUpdate({ gestureId: open.gestureId, operation });
    }
  }

  isEditing(ownerKey: string): boolean
  {
    return this.open?.ownerKey === ownerKey;
  }

  private begin(edit: InspectorEdit): OpenInspectorGesture
  {
    const gestureId = `inspector-${crypto.randomUUID()}`;
    this.engine.beginGesture({ gestureId, kind: "inspector" });
    const open: OpenInspectorGesture = { gestureId, ownerKey: edit.ownerKey, label: edit.label, pending: null, sent: [], updated: false };
    this.open = open;

    if (typeof window !== "undefined") {
      window.addEventListener("pointerdown", this.handleOutsidePointer, true);
    }

    return open;
  }

  private close(): void
  {
    this.open = null;
    this.scheduled?.();
    this.scheduled = null;

    if (typeof window !== "undefined") {
      window.removeEventListener("pointerdown", this.handleOutsidePointer, true);
    }
  }

  private flush(open: OpenInspectorGesture): void
  {
    const operations = open.pending;

    if (operations === null) {
      return;
    }

    open.pending = null;

    try {
      for (const operation of operations) {
        this.engine.gestureUpdate({ gestureId: open.gestureId, operation });
        open.sent.push(operation);
      }
    } catch (reason) {
      this.close();
      this.releaseQuietly(open.gestureId);
      throw reason;
    }

    open.updated = true;
  }

  private flushQuietly(open: OpenInspectorGesture): void
  {
    try {
      this.flush(open);
    } catch {
    }
  }

  private schedule(task: () => void): void
  {
    const run = (): void => {
      this.scheduled = null;
      task();
    };

    if (typeof requestAnimationFrame === "function") {
      const handle = requestAnimationFrame(run);
      this.scheduled = () => cancelAnimationFrame(handle);

      return;
    }

    const handle = setTimeout(run, INSPECTOR_PREVIEW_FALLBACK_MS);
    this.scheduled = () => clearTimeout(handle);
  }

  private releaseQuietly(gestureId: string): void
  {
    try {
      this.engine.cancelGesture(gestureId);
    } catch {
    }
  }

  private readonly handleOutsidePointer = (event: PointerEvent): void => {
    const open = this.open;

    if (open === null) {
      return;
    }

    const owner = event.target instanceof Element ? event.target.closest(`[${INSPECTOR_EDIT_OWNER_ATTRIBUTE}]`) : null;

    if (owner?.getAttribute(INSPECTOR_EDIT_OWNER_ATTRIBUTE) !== open.ownerKey) {
      this.settle();
    }
  };
}
