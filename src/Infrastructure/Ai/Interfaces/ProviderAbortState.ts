export interface ProviderAbortState
{
  readonly signal: AbortSignal;
  readonly abortForTimeout: () => void;
  readonly dispose: () => void;
  readonly timedOut: () => boolean;
}
