export interface HomeIndexOptions
{
  readonly probeDocument?: (path: string) => Promise<boolean>;
}
