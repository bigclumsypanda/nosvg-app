export class DrawingSelectionToggle
{
  static toggle(selection: readonly string[], key: string): readonly string[]
  {
    return selection.includes(key) ? selection.filter((selected) => selected !== key) : [...selection, key];
  }
}
