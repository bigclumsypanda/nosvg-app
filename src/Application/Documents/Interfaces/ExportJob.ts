export interface ExportJob
{
  readonly sequence: number;
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
}
