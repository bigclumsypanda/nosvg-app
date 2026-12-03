// `key` follows the layout (Ctrl+Z is "я" on Russian); non-Latin letters fall back to the physical `code`.
export class ShortcutKey
{
  private static readonly LATIN_LETTER = /^[a-z]$/;

  private static readonly LETTER_CODE = /^Key([A-Z])$/;

  static of(event: { readonly key: string; readonly code?: string }): string
  {
    const key = event.key.toLowerCase();

    if (ShortcutKey.LATIN_LETTER.test(key) || event.code === undefined) {
      return key;
    }

    const physical = ShortcutKey.LETTER_CODE.exec(event.code)?.[1];

    return physical === undefined ? key : physical.toLowerCase();
  }
}
