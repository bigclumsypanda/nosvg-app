import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

export function EditLockChip({ rulersShown }: { readonly rulersShown: boolean })
{
  const { t } = useTranslation("editor");
  const { locked } = useEditLock();

  if (!locked) {
    return null;
  }

  return (
    <span
      className={cn(
        "pointer-events-auto absolute left-1/2 z-20 flex h-7 max-w-[60%] -translate-x-1/2 animate-in items-center gap-1.5 rounded-md border bg-background/90 px-2 text-xs text-muted-foreground shadow-sm fade-in-0 duration-150",
        rulersShown ? "top-9" : "top-4",
      )}
      data-testid="edit-lock"
      role="status"
      title={t("editLock.agentHint")}
    >
      <Lock aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">{t("editLock.agent")}</span>
    </span>
  );
}
