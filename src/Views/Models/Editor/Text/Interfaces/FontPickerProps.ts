export interface FontPickerProps
{
  readonly value: string | undefined;
  readonly customFamily?: string | undefined;
  readonly onChange: (fontId: string) => void;
  readonly ariaLabel: string;
  readonly className?: string;
}
