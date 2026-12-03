import type { KeyboardEvent } from "react";

export class ParameterDraftKeys
{
  static handle(event: KeyboardEvent<HTMLInputElement>, onCancel: () => void): void
  {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();

      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
      event.currentTarget.blur();
    }
  }
}
