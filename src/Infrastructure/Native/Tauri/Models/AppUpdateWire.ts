import type { AppUpdateDownloadProgress } from "@/Application/Ports/Interfaces/AppUpdateDownloadProgress";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";
import type { AppUpdateInstallMode } from "@/Application/Ports/Types/AppUpdateInstallMode";

export class AppUpdateWire
{
  static toCheck(payload: unknown): AppUpdateCheck
  {
    if (!AppUpdateWire.isRecord(payload) || typeof payload["currentVersion"] !== "string") {
      throw new Error("update.check returned a malformed answer");
    }

    const currentVersion = payload["currentVersion"];

    switch (payload["status"]) {
      case "upToDate":
        return { status: "upToDate", currentVersion };

      case "unsupported":
        return { status: "unsupported", currentVersion };

      case "available":
        return AppUpdateWire.toAvailable(payload, currentVersion);

      default:
        throw new Error("update.check returned an unknown status");
    }
  }

  static toProgress(payload: unknown): AppUpdateDownloadProgress | null
  {
    if (!AppUpdateWire.isRecord(payload) || typeof payload["downloaded"] !== "number") {
      return null;
    }

    const total = payload["total"];

    return { downloaded: payload["downloaded"], total: typeof total === "number" ? total : null };
  }

  private static toAvailable(payload: Readonly<Record<string, unknown>>, currentVersion: string): AppUpdateCheck
  {
    const { version, notes, publishedAt, installMode } = payload;

    if (typeof version !== "string" || !AppUpdateWire.isInstallMode(installMode)) {
      throw new Error("update.check announced a malformed release");
    }

    return {
      status: "available",
      currentVersion,
      version,
      notes: typeof notes === "string" ? notes : null,
      publishedAt: typeof publishedAt === "string" ? publishedAt : null,
      installMode,
    };
  }

  private static isInstallMode(value: unknown): value is AppUpdateInstallMode
  {
    return value === "automatic" || value === "elevated" || value === "manual";
  }

  private static isRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
