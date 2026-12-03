export interface FrameMarkupHistory
{
  readonly current: string;
  readonly previous: string | null;
  readonly changedAt: number;
}
