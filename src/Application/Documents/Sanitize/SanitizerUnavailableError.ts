export class SanitizerUnavailableError extends Error
{
  constructor()
  {
    super("SVG sanitizer is unavailable: no DOM environment");
    this.name = "SanitizerUnavailableError";
  }
}
