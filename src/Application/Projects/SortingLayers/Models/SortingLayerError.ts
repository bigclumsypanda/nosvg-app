import type { SortingLayerErrorCode } from "../Types/SortingLayerErrorCode";

export class SortingLayerError extends Error
{
  readonly code: SortingLayerErrorCode;

  constructor(code: SortingLayerErrorCode, message: string)
  {
    super(message);
    this.name = "SortingLayerError";
    this.code = code;
  }
}
