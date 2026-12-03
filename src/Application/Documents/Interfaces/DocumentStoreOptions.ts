import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { DocumentRecoverySink } from "@/Application/Ports/Interfaces/DocumentRecoverySink";

export interface DocumentStoreOptions
{
  readonly recovery?: DocumentRecoverySink;
  readonly index?: DocumentIndexSink;
}
