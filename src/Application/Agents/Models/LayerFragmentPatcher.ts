import type { MutationNotApplied } from "../Interfaces/MutationNotApplied";
import type { LayerFragmentEdit } from "../Types/LayerFragmentEdit";

export class LayerFragmentPatcher
{
  static applyKeepingValid(fragment: string, edits: readonly LayerFragmentEdit[]): { readonly text: string; readonly notApplied: readonly MutationNotApplied[] }
  {
    let text = fragment;
    const notApplied: MutationNotApplied[] = [];

    for (const [index, edit] of edits.entries()) {
      try {
        text = LayerFragmentPatcher.applyOne(text, edit, index);
      } catch (error) {
        notApplied.push({ index, reason: error instanceof Error ? error.message : String(error) });
      }
    }

    return { text, notApplied };
  }

  private static applyOne(text: string, edit: LayerFragmentEdit, index: number): string
  {
    const start = text.indexOf(edit.oldText);

    if (start === -1) {
      throw new Error(`patch_layer: edits[${index}].oldText was not found in the layer; copy it exactly from the svg get_layer returned`);
    }

    if (text.includes(edit.oldText, start + 1)) {
      throw new Error(`patch_layer: edits[${index}].oldText matches more than one place; include more surrounding text`);
    }

    return `${text.slice(0, start)}${edit.newText}${text.slice(start + edit.oldText.length)}`;
  }
}
