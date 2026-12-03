export interface ReleaseNotesProps
{
  // Untrusted: comes from the public release manifest.
  readonly notes: string;
  readonly onOpenLink: (url: string) => void;
}
