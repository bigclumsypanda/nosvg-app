export interface StructuredLoggerOptions
{
  readonly secrets?: readonly string[];
  readonly maxEntries?: number;
  readonly emitToConsole?: boolean;
  readonly now?: () => string;
}
