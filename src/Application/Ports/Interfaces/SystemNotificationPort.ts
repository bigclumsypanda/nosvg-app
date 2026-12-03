import type { SystemNotification } from "@/Application/Ports/Interfaces/SystemNotification";

export interface SystemNotificationPort
{
  showSystemNotification(notification: SystemNotification): Promise<void>;
  ensureSystemNotificationPermission(): Promise<boolean>;
}
