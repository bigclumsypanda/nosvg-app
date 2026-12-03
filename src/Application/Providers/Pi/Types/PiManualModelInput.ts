export interface PiManualModelInput
{
  readonly profileId: string;
  readonly modelId: string;
  readonly isDefault: boolean;
  readonly at: string;
  readonly imageInput: boolean | null;
  readonly contextWindow: number | null;
  readonly maxTokens: number | null;
}
