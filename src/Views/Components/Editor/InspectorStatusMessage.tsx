import { X } from "lucide-react";

import { cn } from "@/Views/Lib/Cn/cn";

import { InspectorIconButton } from "./InspectorIconButton";

interface InspectorStatusMessageProps
{
  readonly tone: "notice" | "error";
  readonly message: string;
  readonly dismissLabel: string;
  readonly onDismiss: () => void;
}

export function InspectorStatusMessage({ tone, message, dismissLabel, onDismiss }: InspectorStatusMessageProps)
{
  const isError = tone === "error";

  return (
    <div
      aria-live={isError ? "assertive" : "polite"}
      className={cn("flex items-start gap-1 rounded-md border px-2 py-1.5 text-xs shadow-sm", isError ? "border-destructive/50 bg-background text-destructive" : "bg-background text-foreground")}
      role={isError ? "alert" : "status"}
    >
      <span className="min-w-0 flex-1 py-0.5">{message}</span>
      <InspectorIconButton className="size-5" label={dismissLabel} onClick={onDismiss}>
        <X aria-hidden="true" />
      </InspectorIconButton>
    </div>
  );
}
