export interface DrawingTextInputProps
{
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly fontSizePx: number;
  readonly onCommit: (text: string) => void;
  readonly onCancel: () => void;
}
