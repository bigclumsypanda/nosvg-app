export interface ComposerSendStopButtonProps
{
  readonly running: boolean;
  readonly disabled: boolean;
  readonly label: string;
  readonly onClick: () => void;
}
