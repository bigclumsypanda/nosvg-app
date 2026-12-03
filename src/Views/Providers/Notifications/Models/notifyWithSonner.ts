import { toast } from "sonner";

import { NOTIFICATIONS_CONFIG } from "../Config/NotificationsConfig";
import type { ShowNotificationOptions } from "../Interfaces/NotificationsContextValue";

export function notifyWithSonner(message: string, options?: ShowNotificationOptions): void
{
  const tone = options?.tone ?? "success";
  const action = options?.action;

  if (tone === "error") {
    toast.error(message, { duration: options?.durationMs ?? NOTIFICATIONS_CONFIG.errorMs, action });

    return;
  }

  if (tone === "info") {
    toast.info(message, { duration: options?.durationMs ?? NOTIFICATIONS_CONFIG.infoMs, action });

    return;
  }

  toast.success(message, { duration: options?.durationMs ?? NOTIFICATIONS_CONFIG.successMs, action });
}
