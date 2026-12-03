export interface AgentCompletion
{
  readonly kind: "finished" | "error";
  readonly message?: string;
}

export interface AgentCompletionAnnouncer
{
  announce(completion: AgentCompletion): Promise<void>;
}
