export interface MockSaveFailure
{
  readonly stage: "before_temp" | "during_serialize" | "before_replace" | "during_replace";
  readonly error?: Error;
}
