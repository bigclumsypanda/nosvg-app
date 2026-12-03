import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { AgentProjectResources } from "./AgentProjectResources";

export interface StandaloneToolSetDependencies
{
  readonly engine: TransactionEngine;
  readonly renderer: RendererAccessPort;
  readonly selection: () => readonly string[];
  readonly resources: AgentProjectResources | null;
  readonly textMeasurer?: TextMeasurer;
}
