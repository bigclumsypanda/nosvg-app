export interface ProviderTimeouts
{
  readonly connectMs?: number;
  readonly responseMs?: number;
  readonly streamIdleMs?: number;
  readonly totalMs?: number;
}
