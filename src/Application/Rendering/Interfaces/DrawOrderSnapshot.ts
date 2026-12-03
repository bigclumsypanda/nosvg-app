import type { DrawOrderDocument } from "./DrawOrderDocument";

export interface DrawOrderSnapshot<TDocument extends DrawOrderDocument>
{
  readonly document: TDocument;
  readonly aliases: ReadonlyMap<string, readonly string[]>;
}
