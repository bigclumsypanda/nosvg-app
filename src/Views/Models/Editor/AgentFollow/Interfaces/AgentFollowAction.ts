export interface AgentFollowAction
{
  readonly frameId: string;
  readonly layerIds: readonly string[];
  readonly at: number;
}
