export type PiAuthPrompt = { readonly type: "text"; readonly message: string; readonly placeholder?: string } | { readonly type: "secret"; readonly message: string; readonly placeholder?: string } | {
  readonly type: "select";
  readonly message: string;
  readonly options: readonly PiAuthPromptOption[];
} | { readonly type: "manual-code"; readonly message: string; readonly placeholder?: string };

export interface PiAuthPromptOption
{
  readonly id: string;
  readonly label: string;
  readonly description?: string;
}
