import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

import { UNKNOWN_HEALTH_CHECK_REASON, UNKNOWN_HEALTH_FAILURE_DETAIL } from "../Config/StartupMessages";
import type { StartupResult } from "../Interfaces/StartupResult";

export class StartupService
{
  static async run(bridge: NativeBridge): Promise<StartupResult>
  {
    let appInfo: AppMetadata;

    try {
      appInfo = await bridge.getAppMetadata();
    } catch (error) {
      return {
        status: "failed",
        error: {
          code: "native.unavailable",
          detail: StartupService.describeError(error),
        },
      };
    }

    let health: AppHealth;

    try {
      health = await bridge.getAppHealth();
    } catch (error) {
      return {
        status: "failed",
        error: {
          code: "native.unavailable",
          detail: StartupService.describeError(error),
        },
      };
    }

    if (!health.ok) {
      const failedChecks = health.checks.filter((check) => !check.ok);
      let detail: string;

      if (failedChecks.length > 0) {
        detail = failedChecks
          .map((check) => `${check.id}: ${check.detail ?? UNKNOWN_HEALTH_CHECK_REASON}`)
          .join("\n");
      } else {
        detail = UNKNOWN_HEALTH_FAILURE_DETAIL;
      }

      return {
        status: "failed",
        error: {
          code: "native.health_failed",
          detail,
        },
      };
    }

    return { status: "ready", appInfo, health };
  }

  static isReady(result: StartupResult): result is StartupResult & {
    status: "ready";
    appInfo: AppMetadata;
    health: AppHealth;
  }
  {
    return result.status === "ready" && result.appInfo !== undefined && result.health !== undefined;
  }

  private static describeError(error: unknown): string
  {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }
}
