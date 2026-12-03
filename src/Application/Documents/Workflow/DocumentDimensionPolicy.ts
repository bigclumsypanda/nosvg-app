import { MIN_DOCUMENT_DIMENSION } from "../Config/DocumentWorkflowConfig";

export class DocumentDimensionPolicy
{
  static isValidDocumentDimension(value: number): boolean
  {
    return Number.isInteger(value) && value >= MIN_DOCUMENT_DIMENSION;
  }
}
