import { invoke } from "@tauri-apps/api/core";

import type { SystemNotification } from "@/Application/Ports/Interfaces/SystemNotification";
import type { SystemNotificationPort } from "@/Application/Ports/Interfaces/SystemNotificationPort";

import type { NativeNotificationPermission } from "../Interfaces/NativeNotificationPermission";

// Not the notification plugin: it drops its D-Bus connection after sending, and GNOME then removes the entry unseen.
export class SystemNotificationAdapter
{
  static create(): SystemNotificationPort
  {
    return {
      async showSystemNotification(notification: SystemNotification): Promise<void>
      {
        if (await SystemNotificationAdapter.nativePermission() === "denied") {
          return;
        }

        try {
          await invoke("app.notify", { title: notification.title, body: notification.body });
        } catch (error) {
          console.warn("[nosvg] system notification unavailable", error);
        }
      },

      async ensureSystemNotificationPermission(): Promise<boolean>
      {
        return await SystemNotificationAdapter.nativePermission() !== "denied";
      },
    };
  }

  private static async nativePermission(): Promise<NativeNotificationPermission>
  {
    try {
      if (await invoke<boolean | null>("plugin:notification|is_permission_granted")) {
        return "granted";
      }
    } catch (error) {
      console.warn("[nosvg] system notification permission unreadable", error);

      return "unknown";
    }

    try {
      const state = await invoke<string>("plugin:notification|request_permission");

      if (state === "granted") {
        return "granted";
      }

      if (state === "denied") {
        return "denied";
      }

      return "unknown";
    } catch (error) {
      console.warn("[nosvg] system notification permission request failed", error);

      return "unknown";
    }
  }
}
