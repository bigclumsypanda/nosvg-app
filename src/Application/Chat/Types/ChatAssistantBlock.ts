export type ChatAssistantBlock = { readonly type: "reasoning"; readonly id: string; readonly text: string } | { readonly type: "text"; readonly id: string; readonly text: string } | {
  readonly type: "tool";
  readonly id: string;
  readonly toolCallId: string;
};
