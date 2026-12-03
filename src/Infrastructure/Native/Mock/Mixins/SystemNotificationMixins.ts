import type { SystemNotification } from "@/Application/Ports/Interfaces/SystemNotification";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const systemNotificationMockMethods = {
  showSystemNotification(this: MockNativeBridge, notification: SystemNotification): Promise<void>
  {
    this.calls.push("showSystemNotification");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (this.nextSystemNotificationPermission) {
      this.lastSystemNotification = notification;
    }

    return Promise.resolve();
  },

  ensureSystemNotificationPermission(this: MockNativeBridge): Promise<boolean>
  {
    this.calls.push("ensureSystemNotificationPermission");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextSystemNotificationPermission);
  },
};
