import { DrawingLayerCounter } from "@/Application/Drawing/Models/DrawingLayerCounter";
import { LayerEditCommitService } from "@/Application/Drawing/Models/LayerEditCommitService";
import { LayerEditEligibility } from "@/Application/Drawing/Models/LayerEditEligibility";
import { LayerEditStarter } from "@/Application/Drawing/Models/LayerEditStarter";
import { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { DrawingEditTarget } from "../Interfaces/DrawingEditTarget";
import type { DrawingSessionHostDependencies } from "../Interfaces/DrawingSessionHostDependencies";
import type { DrawingEditBlocker } from "../Types/DrawingEditBlocker";

export class DrawingSessionHost
{
  private sessionValue: LayerEditSession | null = null;
  private targetValue: DrawingEditTarget | null = null;
  private frameIdValue: FrameId | null = null;
  private lockedEngine: TransactionEngine | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly dependencies: DrawingSessionHostDependencies;

  constructor(dependencies: DrawingSessionHostDependencies)
  {
    this.dependencies = dependencies;
  }

  get session(): LayerEditSession | null
  {
    return this.sessionValue;
  }

  get target(): DrawingEditTarget | null
  {
    return this.targetValue;
  }

  get frameId(): FrameId | null
  {
    return this.frameIdValue;
  }

  blocker(frameId: FrameId | null, layerId: string): DrawingEditBlocker | null
  {
    const engine = frameId === null ? null : this.engineOf(frameId);

    if (engine === null) {
      return "no-frame";
    }

    return LayerEditEligibility.blocker(new LayerService(engine).project(), layerId);
  }

  openNew(frameId: FrameId): boolean
  {
    const engine = this.engineOf(frameId);
    const coordinator = this.dependencies.projectFiles().coordinator();

    if (engine === null || coordinator === null) {
      return false;
    }

    const name = this.dependencies.labels.layerName(DrawingLayerCounter.nextIndex(coordinator, frameId));
    const start = LayerEditStarter.forNewLayer(engine, name);
    this.begin(frameId, engine, new LayerEditSession(start), { layerId: start.layerId, name, isNewLayer: true });

    return true;
  }

  openLayer(frameId: FrameId, layerId: string): boolean
  {
    const engine = this.engineOf(frameId);

    if (engine === null || this.blocker(frameId, layerId) !== null) {
      return false;
    }

    const start = LayerEditStarter.forLayer(engine, layerId);

    if (start === null) {
      return false;
    }

    const name = engine.manifest.layers[layerId]?.name ?? layerId;
    this.begin(frameId, engine, new LayerEditSession(start), { layerId, name, isNewLayer: false });

    return true;
  }

  commit(liveFrameId: FrameId | null): void
  {
    const session = this.sessionValue;
    const target = this.targetValue;
    const frameId = this.frameIdValue;
    const coordinator = this.dependencies.projectFiles().coordinator();

    if (session === null || target === null || frameId === null || coordinator === null || !session.isDirty) {
      return;
    }

    try {
      const result = LayerEditCommitService.commit(coordinator, {
        frameId,
        layerId: target.layerId,
        root: session.output(),
        layerName: target.name,
        description: this.dependencies.labels.description,
        bridgeCommit: frameId !== liveFrameId,
      });

      session.markCommitted();
      this.targetValue = { ...target, isNewLayer: result.layerId === null && target.isNewLayer };
      this.dependencies.onCommitted(result);
    } catch (error) {
      console.warn("[nosvg] drawing commit failed", error);
    }
  }

  close(liveFrameId: FrameId | null): void
  {
    this.commit(liveFrameId);
    this.release();
    this.sessionValue = null;
    this.targetValue = null;
    this.frameIdValue = null;
  }

  private begin(frameId: FrameId, engine: TransactionEngine, session: LayerEditSession, target: DrawingEditTarget): void
  {
    this.release();
    this.sessionValue = session;
    this.targetValue = target;
    this.frameIdValue = frameId;
    this.lockedEngine = engine;
    engine.agentGate.lock(this.dependencies.labels.agentLockReason(target.name));

    this.unsubscribe = engine.subscribe((event) => {
      if (event.type === "agent_refused") {
        this.dependencies.onAgentRefused();
      }
    });
  }

  private release(): void
  {
    this.lockedEngine?.agentGate.lock(null);
    this.unsubscribe?.();
    this.lockedEngine = null;
    this.unsubscribe = null;
  }

  private engineOf(frameId: FrameId): TransactionEngine | null
  {
    try {
      return this.dependencies.projectFiles().coordinator()?.adapterFor(frameId).engine ?? null;
    } catch {
      return null;
    }
  }
}
