export type ProviderSuggestedAction =
  | "none"
  | "retry"
  | "refresh-credentials"
  | "check-access"
  | "choose-model"
  | "check-capability"
  | "narrow-context"
  | "start-fresh-chat"
  | "continue-from-tool-result"
  | "user-retry";
