import { WHOLE_DOCUMENT_ID } from "../Config/DocumentReadBudgets";

export class WholeDocumentScope
{
  static isWholeDocumentId(layerId: string): boolean
  {
    return layerId === WHOLE_DOCUMENT_ID;
  }
}
