import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import { FrameToolSummary } from "./FrameToolSummary";

export class FrameMutationToolSupport
{
  static coordinatorOf(dependencies: FrameManagementToolDependencies): ProjectTransactionCoordinator | null
  {
    return dependencies.coordinator();
  }

  static packNameOf(dependencies: FrameManagementToolDependencies): string | null
  {
    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return null;
    }

    const pack = coordinator.state.packs.find((candidate) => candidate.id === dependencies.scope.packId);

    return pack === undefined ? null : pack.name;
  }

  static detailOf(dependencies: FrameManagementToolDependencies, frameId: string): Record<string, unknown> | null
  {
    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return null;
    }

    const frame: Frame | undefined = coordinator.state.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined || frame.packId !== dependencies.scope.packId) {
      return null;
    }

    return FrameToolSummary.detail(frame);
  }

  static agentLockOf(coordinator: ProjectTransactionCoordinator, frameId: string): string | null
  {
    try {
      return coordinator.adapterFor(frameId as FrameId).engine.agentGate.reason;
    } catch {
      return null;
    }
  }

  static frameNameOf(detail: Record<string, unknown>, fallback: string): string
  {
    const name = detail["name"];

    return typeof name === "string" && name.length > 0 ? name : fallback;
  }
}
