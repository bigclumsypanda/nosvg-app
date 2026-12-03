import { EditClipboard } from "@/Domain/Editing/Models/EditClipboard";
import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export class DrawingClipboard
{
  private items: readonly SvgElement[] = [];

  get hasItems(): boolean
  {
    return this.items.length > 0;
  }

  copy(session: LayerEditSession, keys: readonly string[]): void
  {
    const copied = EditClipboard.copy(session.root, keys, session.base);

    if (copied.length > 0) {
      this.items = copied;
    }
  }

  paste(session: LayerEditSession): { readonly root: SvgElement; readonly keys: readonly string[] } | null
  {
    if (this.items.length === 0) {
      return null;
    }

    return EditClipboard.paste(session.root, this.items, { base: session.base, ids: session.ids, nextKey: session.nextKey });
  }
}
