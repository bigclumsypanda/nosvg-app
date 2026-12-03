import type { PreparedVectorFile } from "./PreparedVectorFile";

export interface VectorFilePreparer
{
  prepareVector(name: string, bytes: Uint8Array): Promise<PreparedVectorFile>;
}
