import type { AppUpdateRelease } from "@/Application/Ports/Interfaces/AppUpdateRelease";
import type { AppUpdateState } from "@/Application/Updates/Types/AppUpdateState";

import type { AppUpdateStatusView } from "./Interfaces/AppUpdateStatusView";
import type { AppUpdateText } from "./Interfaces/AppUpdateText";

export class AppUpdateStatusPresenter
{
  static present(state: AppUpdateState, lastChecked: string | null): AppUpdateStatusView
  {
    switch (state.phase) {
      case "idle":
        return { tone: "neutral", title: { key: "updates.status.idle" }, detail: null, actions: ["check"], release: null };

      case "checking":
        return { tone: "busy", title: { key: "updates.status.checking" }, detail: null, actions: [], release: null };

      case "upToDate":
        return { tone: "success", title: { key: "updates.status.upToDate" }, detail: AppUpdateStatusPresenter.lastChecked(lastChecked), actions: ["check"], release: null };

      case "unsupported":
        return { tone: "neutral", title: { key: "updates.status.unsupported" }, detail: { key: "updates.detail.unsupported" }, actions: ["releasePage", "check"], release: null };

      case "available":
        return AppUpdateStatusPresenter.available(state.release);

      case "downloading":
        return { tone: "busy", title: AppUpdateStatusPresenter.versioned("updates.status.downloading", state.release), detail: null, progress: state.progress, actions: [], release: state.release };

      case "ready":
        return AppUpdateStatusPresenter.ready(state.release);

      case "installing":
        return AppUpdateStatusPresenter.installing(state.release);

      case "failed":
        return AppUpdateStatusPresenter.failed(state);

      default:
        return AppUpdateStatusPresenter.assertNever(state);
    }
  }

  static isActionable(state: AppUpdateState): boolean
  {
    switch (state.phase) {
      case "available":
      case "ready":
      case "installing":
        return true;

      case "failed":
        return state.release !== null;

      default:
        return false;
    }
  }

  private static available(release: AppUpdateRelease): AppUpdateStatusView
  {
    const title = AppUpdateStatusPresenter.versioned("updates.status.available", release);

    if (release.installMode === "manual") {
      return { tone: "attention", title, detail: { key: "updates.detail.manual" }, actions: ["releasePage"], release };
    }

    return { tone: "attention", title, detail: { key: "updates.detail.available" }, actions: ["download"], release };
  }

  private static ready(release: AppUpdateRelease): AppUpdateStatusView
  {
    const detailKey = release.installMode === "elevated" ? "updates.detail.readyElevated" : "updates.detail.ready";

    return { tone: "attention", title: AppUpdateStatusPresenter.versioned("updates.status.ready", release), detail: { key: detailKey }, actions: ["install"], release };
  }

  private static installing(release: AppUpdateRelease): AppUpdateStatusView
  {
    const detailKey = release.installMode === "elevated" ? "updates.detail.installingElevated" : "updates.detail.installing";

    return { tone: "busy", title: AppUpdateStatusPresenter.versioned("updates.status.installing", release), detail: { key: detailKey }, actions: [], release };
  }

  private static failed(state: Extract<AppUpdateState, { phase: "failed" }>): AppUpdateStatusView
  {
    const { release } = state;

    if (state.step === "check" || release === null) {
      return { tone: "error", title: { key: "updates.status.checkFailed" }, detail: { key: "updates.detail.network" }, actions: ["check"], release: null };
    }

    if (state.step === "download") {
      return {
        tone: "error",
        title: AppUpdateStatusPresenter.versioned("updates.status.downloadFailed", release),
        detail: { key: "updates.detail.network" },
        actions: ["download", "releasePage"],
        release,
      };
    }

    return {
      tone: "error",
      title: AppUpdateStatusPresenter.versioned("updates.status.installFailed", release),
      detail: { key: "updates.detail.installFailed" },
      actions: ["install", "releasePage"],
      release,
    };
  }

  private static versioned(key: string, release: AppUpdateRelease): AppUpdateText
  {
    return { key, values: { version: release.version } };
  }

  private static lastChecked(time: string | null): AppUpdateText | null
  {
    return time === null ? null : { key: "updates.detail.lastChecked", values: { time } };
  }

  private static assertNever(value: never): never
  {
    throw new Error(`Unexpected update state: ${JSON.stringify(value)}`);
  }
}
