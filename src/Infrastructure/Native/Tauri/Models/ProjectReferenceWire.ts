import type { AgentEntries } from "@/Application/Projects/ProjectFiles/Interfaces/AgentEntries";

import type { ProjectReferenceWireEntries } from "../Interfaces/ProjectReferenceWireEntries";
import { BinaryPayload } from "./BinaryPayload";

export class ProjectReferenceWire
{
  static toWire(agent: AgentEntries): { readonly index: string | null; readonly images: Record<string, number[]> }
  {
    return { index: agent.referencesIndex, images: BinaryPayload.toArrayMap(agent.referenceImages) };
  }

  static fromWire(wire: ProjectReferenceWireEntries | undefined): Pick<AgentEntries, "referencesIndex" | "referenceImages">
  {
    return {
      referencesIndex: wire?.index ?? null,
      referenceImages: BinaryPayload.toBytesMap(wire?.images),
    };
  }
}
