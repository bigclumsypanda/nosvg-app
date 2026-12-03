import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { BoundedHistory } from "../../History/Models/BoundedHistory";
import { TransactionIdFactory } from "../../Transaction/Models/TransactionIdFactory";
import { DEFAULT_MAX_HISTORY_BYTES, DEFAULT_MAX_HISTORY_ENTRIES, DOM_TRANSFORM_GESTURES, MAX_IDEMPOTENCY_ENTRIES } from "../Config/EngineLimits";
import type { CommitResult } from "../Interfaces/CommitResult";
import type { CommittedTransaction } from "../Interfaces/CommittedTransaction";
import type { EngineInitialState } from "../Interfaces/EngineInitialState";
import type { GestureEndInput } from "../Interfaces/GestureEndInput";
import type { GestureSession } from "../Interfaces/GestureSession";
import type { GestureStartInput } from "../Interfaces/GestureStartInput";
import type { GestureUpdateInput } from "../Interfaces/GestureUpdateInput";
import type { IdempotencyRecord } from "../Interfaces/IdempotencyRecord";
import type { SubmitInput } from "../Interfaces/SubmitInput";
import type { TransactionEngineOptions } from "../Interfaces/TransactionEngineOptions";
import type { UndoRedoResult } from "../Interfaces/UndoRedoResult";
import type { TransactionEvent } from "../Types/TransactionEvent";
import type { TransactionEventListener } from "../Types/TransactionEventListener";
import { AgentCommitGate } from "./AgentCommitGate";
import { EngineBusyError } from "./EngineBusyError";
import { EngineStateSeed } from "./EngineStateSeed";
import { GestureCoalescer } from "./GestureCoalescer";
import { HistoryBytes } from "./HistoryBytes";
import { OperationSanitization } from "./OperationSanitization";
import { SanitizerFallback } from "./SanitizerFallback";
import { StaleRevisionError } from "./StaleRevisionError";
import { StateFreezer } from "./StateFreezer";
import { TransactionSummary } from "./TransactionSummary";

export class TransactionEngine
{
  private state: DocumentState;
  private readonly undoHistory: BoundedHistory<CommittedTransaction>;
  private readonly redoHistory: BoundedHistory<CommittedTransaction>;
  private readonly idempotency = new Map<string, IdempotencyRecord>();
  private readonly listeners = new Set<TransactionEventListener>();
  private gesture: GestureSession | null = null;
  readonly agentGate = new AgentCommitGate();
  private previewRevisionValue = 0;
  private readonly maxHistoryBytes: number;
  private readonly sanitizeSubtree: (xml: string) => string;
  private readonly sanitizeDocument: (svg: string) => string;

  constructor(initial: EngineInitialState, options: TransactionEngineOptions = {})
  {
    this.state = EngineStateSeed.from(initial, initial.revision ?? 1);

    const fallbackSanitizer = (xml: string): string => SanitizerFallback.rejectActiveContent(xml);
    this.maxHistoryBytes = options.maxHistoryBytes ?? DEFAULT_MAX_HISTORY_BYTES;
    this.sanitizeSubtree = options.sanitizeSubtree ?? fallbackSanitizer;
    this.sanitizeDocument = options.sanitizeDocument ?? fallbackSanitizer;

    this.undoHistory = new BoundedHistory({
      maxEntries: options.maxHistoryEntries ?? DEFAULT_MAX_HISTORY_ENTRIES,
      maxBytes: this.maxHistoryBytes,
    });

    this.redoHistory = new BoundedHistory({
      maxEntries: options.maxHistoryEntries ?? DEFAULT_MAX_HISTORY_ENTRIES,
      maxBytes: this.maxHistoryBytes,
    });
  }

  get revision(): number
  {
    return this.state.revision;
  }

  get previewRevision(): number
  {
    return this.previewRevisionValue;
  }

  get canUndo(): boolean
  {
    return this.undoHistory.size > 0;
  }

  get canRedo(): boolean
  {
    return this.redoHistory.size > 0;
  }

  get manifest(): NoSvgManifest
  {
    return this.state.manifest;
  }

  get artwork(): string
  {
    return SvgSerializer.serialize(this.state.artwork);
  }

  get hasPreviewOverlay(): boolean
  {
    return this.gesture !== null && !DOM_TRANSFORM_GESTURES.has(this.gesture.kind) && this.gesture.operations.length > 0;
  }

  get previewArtwork(): string
  {
    const gesture = this.gesture;
    const artwork = gesture !== null && !DOM_TRANSFORM_GESTURES.has(gesture.kind) ? gesture.overlay.artwork : this.state.artwork;

    return SvgSerializer.serialize(artwork);
  }

  get preview(): Uint8Array | null
  {
    return this.state.preview;
  }

  get references(): Readonly<Record<string, Uint8Array>>
  {
    return this.state.references;
  }

  treeState(): { readonly artwork: SvgTree; readonly manifest: NoSvgManifest }
  {
    return { artwork: this.state.artwork, manifest: this.state.manifest };
  }

  parameterDiagnostics(): readonly BrokenParameterBinding[]
  {
    return ParameterBindingValidator.findBrokenBindings(this.state.manifest, this.state.artwork);
  }

  snapshot(id: DocumentId): {
    readonly id: DocumentId;
    readonly revision: number;
    readonly manifest: NoSvgManifest;
    readonly artwork: string;
    readonly preview: Uint8Array | null;
    readonly references: Readonly<Record<string, Uint8Array>>;
  }
  {
    return {
      id,
      revision: this.state.revision,
      manifest: this.state.manifest,
      artwork: this.artwork,
      preview: this.state.preview,
      references: this.state.references,
    };
  }

  undoEntries(): readonly { summary: string; revision: number }[]
  {
    return this.undoHistory.snapshot().map((entry) => ({
      summary: entry.summary,
      revision: entry.after.revision,
    }));
  }

  submit(input: SubmitInput): CommitResult
  {
    if (input.idempotencyId !== undefined) {
      const replayed = this.replayIfCommitted(input.idempotencyId);

      if (replayed !== undefined) {
        return replayed;
      }
    }

    this.agentGate.assertAllowed(input.source, (reason) => this.emit({ type: "agent_refused", revision: this.state.revision, reason }));
    this.assertIdle();

    return this.commitCore(input);
  }

  undo(): UndoRedoResult
  {
    this.assertIdle();
    const transaction = this.undoHistory.pop();

    if (transaction === undefined) {
      throw new Error("nothing to undo");
    }

    const revision = this.state.revision + 1;
    this.state = StateFreezer.freeze({ ...transaction.before, revision });
    this.previewRevisionValue += 1;
    this.redoHistory.push(transaction, transaction.estimatedBytes);
    this.prune();

    this.emit({
      type: "undone",
      transactionId: transaction.id,
      revision,
      summary: `Undo: ${transaction.summary}`,
      affectedIds: transaction.affectedIds,
      source: transaction.source,
    });

    return {
      transactionId: transaction.id,
      revision,
      summary: `Undo: ${transaction.summary}`,
      affectedIds: transaction.affectedIds,
    };
  }

  redo(): UndoRedoResult
  {
    this.assertIdle();
    const transaction = this.redoHistory.pop();

    if (transaction === undefined) {
      throw new Error("nothing to redo");
    }

    const revision = this.state.revision + 1;
    this.state = StateFreezer.freeze({ ...transaction.after, revision });
    this.previewRevisionValue += 1;
    this.undoHistory.push(transaction, transaction.estimatedBytes);
    this.prune();

    this.emit({
      type: "redone",
      transactionId: transaction.id,
      revision,
      summary: `Redo: ${transaction.summary}`,
      affectedIds: transaction.affectedIds,
      source: transaction.source,
    });

    return {
      transactionId: transaction.id,
      revision,
      summary: `Redo: ${transaction.summary}`,
      affectedIds: transaction.affectedIds,
    };
  }

  adopt(initial: EngineInitialState): void
  {
    this.assertIdle();
    const revision = this.state.revision + 1;
    this.state = EngineStateSeed.from(initial, revision);
    this.previewRevisionValue += 1;
    this.emit({ type: "state_adopted", revision });
  }

  beginGesture(input: GestureStartInput): void
  {
    this.assertIdle();

    if (input.gestureId.length === 0) {
      throw new Error("gestureId must be non-empty");
    }

    this.gesture = {
      gestureId: input.gestureId,
      kind: input.kind,
      base: this.state,
      overlay: this.state,
      operations: [],
    };
  }

  gestureUpdate(input: GestureUpdateInput): string
  {
    const session = this.requireGesture(input.gestureId);
    const next = OperationApplier.applyAll(session.overlay, [input.operation]);
    session.overlay = next;
    session.operations.push(input.operation);
    this.previewRevisionValue += 1;
    this.emit({ type: "gesture_updated", revision: this.state.revision });

    return SvgSerializer.serialize(next.artwork);
  }

  endGesture(input: GestureEndInput): CommitResult
  {
    const session = this.requireGesture(input.gestureId);
    const operations = GestureCoalescer.coalesce(session.operations);
    // Release the session before committing so an empty or invalid gesture cannot wedge the engine behind EngineBusyError.
    this.gesture = null;
    this.previewRevisionValue += 1;

    try {
      return this.commitCore({
        ...input.commit,
        baseRevision: session.base.revision,
        operations,
      });
    } catch (error) {
      this.emit({ type: "gesture_updated", revision: this.state.revision });
      throw error;
    }
  }

  cancelGesture(gestureId: string): void
  {
    if (this.gesture === null || this.gesture.gestureId !== gestureId) {
      throw new Error(`no open gesture '${gestureId}'`);
    }

    this.gesture = null;
    this.previewRevisionValue += 1;
    this.emit({ type: "gesture_updated", revision: this.state.revision });
  }

  subscribe(listener: TransactionEventListener): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private assertIdle(): void
  {
    if (this.gesture !== null) {
      throw new EngineBusyError();
    }
  }

  private requireGesture(gestureId: string): GestureSession
  {
    if (this.gesture === null || this.gesture.gestureId !== gestureId) {
      throw new Error(`no open gesture '${gestureId}'`);
    }

    return this.gesture;
  }

  private replayIfCommitted(idempotencyId: string): CommitResult | undefined
  {
    const replay = this.idempotency.get(idempotencyId);

    if (replay === undefined) {
      return undefined;
    }

    return { ...replay, deduplicated: true };
  }

  private commitCore(input: SubmitInput): CommitResult
  {
    if (input.idempotencyId !== undefined) {
      const replayed = this.replayIfCommitted(input.idempotencyId);

      if (replayed !== undefined) {
        return replayed;
      }
    }

    if (input.baseRevision !== this.state.revision) {
      throw new StaleRevisionError(input.baseRevision, this.state.revision);
    }

    if (input.operations.length === 0) {
      throw new Error("a transaction must contain at least one operation");
    }

    const operations = OperationSanitization.sanitize(input.operations, this.sanitizeSubtree, this.sanitizeDocument);

    const applied = OperationApplier.applyAll(this.state, operations);
    const before = this.state;
    const after = { ...applied, revision: before.revision + 1 };
    const summary = TransactionSummary.generate(before, operations);
    const affectedIds = TransactionSummary.collectAffectedIds(operations);

    const transaction: CommittedTransaction = {
      id: input.id ?? TransactionIdFactory.create(),
      source: input.source,
      baseRevision: input.baseRevision,
      operations,
      createdAt: new Date().toISOString(),
      ...(input.idempotencyId !== undefined ? { idempotencyId: input.idempotencyId } : {}),
      ...(input.label !== undefined ? { label: input.label } : {}),
      before,
      after,
      summary,
      affectedIds,
      estimatedBytes: HistoryBytes.stateDelta(before, after),
    };

    this.state = StateFreezer.freeze(after);
    this.previewRevisionValue += 1;
    this.undoHistory.push(transaction, transaction.estimatedBytes);
    this.redoHistory.clear();
    this.prune();

    if (input.idempotencyId !== undefined) {
      this.idempotency.set(input.idempotencyId, {
        transactionId: transaction.id,
        revision: after.revision,
        source: transaction.source,
        summary,
        affectedIds,
      });

      this.evictIdempotency();
    }

    this.emit({
      type: "committed",
      transactionId: transaction.id,
      revision: after.revision,
      summary,
      affectedIds,
      source: transaction.source,
      ...(input.idempotencyId !== undefined ? { idempotencyId: input.idempotencyId } : {}),
    });

    return {
      transactionId: transaction.id,
      revision: after.revision,
      source: transaction.source,
      summary,
      affectedIds,
      deduplicated: false,
    };
  }

  private prune(): void
  {
    const removed = this.undoHistory.prune() + this.redoHistory.prune();

    if (removed > 0) {
      this.emit({ type: "history_pruned", revision: this.state.revision, removed });
    }
  }

  private evictIdempotency(): void
  {
    while (this.idempotency.size > MAX_IDEMPOTENCY_ENTRIES) {
      const oldest = this.idempotency.keys().next().value;

      if (oldest === undefined) {
        break;
      }

      this.idempotency.delete(oldest);
    }
  }

  private emit(event: TransactionEvent): void
  {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        // A throwing listener must not fail an applied mutation or starve the remaining listeners.
        console.error("[nosvg] transaction listener failed:", error);
      }
    }
  }
}
