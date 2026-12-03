import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";

export interface ExternalOpenQueue
{
  enqueue(event: ExternalOpenEvent): void;
  dispose(): void;
}
