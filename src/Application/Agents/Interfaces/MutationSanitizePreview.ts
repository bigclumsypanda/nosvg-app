export interface MutationSanitizePreview
{
  readonly svg: string;
  readonly warnings: readonly { readonly code: string; readonly message: string }[];
}
