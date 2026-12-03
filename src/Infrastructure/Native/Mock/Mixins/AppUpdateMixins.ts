import type { AppUpdateDownloadProgress } from "@/Application/Ports/Interfaces/AppUpdateDownloadProgress";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const appUpdateMockMethods = {
  checkForAppUpdate(this: MockNativeBridge): Promise<AppUpdateCheck>
  {
    this.calls.push("checkForAppUpdate");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextAppUpdateCheck ?? { status: "upToDate", currentVersion: this.metadata.version });
  },

  downloadAppUpdate(this: MockNativeBridge, onProgress: (progress: AppUpdateDownloadProgress) => void): Promise<void>
  {
    this.calls.push("downloadAppUpdate");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    onProgress({ downloaded: 512, total: 1024 });
    onProgress({ downloaded: 1024, total: 1024 });

    return Promise.resolve();
  },

  installAppUpdate(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("installAppUpdate");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.appUpdateInstalled = true;

    return Promise.resolve();
  },
};
