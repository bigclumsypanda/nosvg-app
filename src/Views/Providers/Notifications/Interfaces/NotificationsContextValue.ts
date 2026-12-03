export type NotificationTone = "success" | "info" | "error";

export interface ShowNotificationOptions
{
  readonly tone?: NotificationTone;
  readonly durationMs?: number;
  readonly completion?: boolean;
  readonly action?: NotificationAction;
}

export interface NotificationAction
{
  readonly label: string;
  readonly onClick: () => void;
}

export interface NotificationsContextValue
{
  notify(this: void, message: string, options?: ShowNotificationOptions): void;
}
