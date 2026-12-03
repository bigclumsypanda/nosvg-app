import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { AgentRunScope } from "./AgentRunScope";

export interface ScopedSvgToolDependencies
{
  readonly scope: AgentRunScope;
  readonly packFrameIds: () => ReadonlySet<string>;
  readonly engineFor: (frameId: string) => TransactionEngine | null;
  readonly renderer: RendererAccessPort;
  readonly selection?: () => readonly string[];
  readonly sortingLayers?: () => readonly SortingLayer[];
  readonly noteFrameCommit?: (frameId: string, summary: string) => void;
  readonly duplicateFrame?: (frameId: string) => { readonly frameId: string; readonly name: string };
  readonly textMeasurer?: TextMeasurer;
}
