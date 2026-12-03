export interface NativeHealthCheck
{
  readonly id: string;
  readonly ok: boolean;
  readonly detail?: string;
}
