import { Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/Views/Components/Ui/button";

import { InspectorIconButton } from "./InspectorIconButton";

interface ConfirmDeleteButtonProps
{
  readonly label: string;
  readonly confirmLabel: string;
  readonly disabled?: boolean;
  readonly onConfirm: () => void;
}

export function ConfirmDeleteButton({ label, confirmLabel, disabled = false, onConfirm }: ConfirmDeleteButtonProps)
{
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <InspectorIconButton disabled={disabled} label={label} onClick={() => setArmed(true)}>
        <Trash2 aria-hidden="true" />
      </InspectorIconButton>
    );
  }

  return (
    <Button
      autoFocus
      className="h-6 px-2 text-xs"
      disabled={disabled}
      size="sm"
      type="button"
      variant="destructive"
      onBlur={() => setArmed(false)}
      onClick={() => {
        setArmed(false);
        onConfirm();
      }}
    >
      {confirmLabel}
    </Button>
  );
}
