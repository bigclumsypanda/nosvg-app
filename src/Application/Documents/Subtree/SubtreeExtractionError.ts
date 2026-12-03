export class SubtreeExtractionError extends Error
{
  readonly code: "invalid_selection" | "invalid_revision";

  constructor(code: "invalid_selection" | "invalid_revision", message: string)
  {
    super(message);
    this.name = "SubtreeExtractionError";
    this.code = code;
  }
}
