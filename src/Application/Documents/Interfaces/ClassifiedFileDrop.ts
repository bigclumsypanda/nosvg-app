import type { FileDropClassification } from "../Types/FileDropClassification";
import type { FileDropInput } from "./FileDropInput";

export interface ClassifiedFileDrop extends FileDropInput
{
  readonly classification: FileDropClassification;
}
