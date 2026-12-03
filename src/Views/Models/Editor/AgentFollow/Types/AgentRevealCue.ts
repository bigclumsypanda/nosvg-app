export type AgentRevealCue = {
  readonly kind: "reveal";
  readonly phase: "intent" | "commit";
  readonly toolCallId: string;
  readonly frameId: string;
  readonly layerIds: readonly string[];
};
