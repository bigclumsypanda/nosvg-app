import { afterEach, describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { AppUpdateInstallMode } from "@/Application/Ports/Types/AppUpdateInstallMode";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { APP_UPDATE_CONFIG } from "@/Application/Updates/Config/AppUpdateConfig";
import { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const RELEASE = { version: "9.9.1", notes: "- Faster canvas", publishedAt: null } as const;

async function createService(installMode: AppUpdateInstallMode = "automatic"): Promise<{ bridge: MockNativeBridge; service: AppUpdateService }>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());

  await persistence.init();
  bridge.nextAppUpdateCheck = { status: "available", currentVersion: "9.9.0", ...RELEASE, installMode };

  return { bridge, service: new AppUpdateService({ port: bridge, preferences: PreferencesServiceFactory.create(persistence.preferences) }) };
}

describe("AppUpdateService", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("downloads a new release on its own but installs it only once the shell lets the app restart", async () => {
    const { bridge, service } = await createService();
    let restartAllowed = false;

    service.setInstallGuard(() => Promise.resolve(restartAllowed));
    await service.check();

    expect(service.getSnapshot().state).toMatchObject({ phase: "ready", release: { version: "9.9.1" } });

    await service.install();

    expect(bridge.appUpdateInstalled).toBe(false);
    expect(service.getSnapshot().state.phase).toBe("ready");

    restartAllowed = true;
    bridge.failWith = new Error("administrator prompt dismissed");
    await service.install();

    expect(service.getSnapshot().state).toMatchObject({ phase: "failed", step: "install", release: { version: "9.9.1" } });

    bridge.failWith = undefined;
    await service.install();

    expect(bridge.appUpdateInstalled).toBe(true);
  });

  it("only announces a release it cannot install itself, and one found while automatic updates are off", async () => {
    const manual = await createService("manual");
    const switchedOff = await createService();

    await switchedOff.service.setAutomatic(false);
    await manual.service.check();
    await switchedOff.service.check();

    expect(manual.service.getSnapshot().state.phase).toBe("available");
    expect(switchedOff.service.getSnapshot().state.phase).toBe("available");
    expect(manual.bridge.calls).not.toContain("downloadAppUpdate");
    expect(switchedOff.bridge.calls).not.toContain("downloadAppUpdate");
  });

  it("checks in the background with automatic updates off too, and downloads only once they are on", async () => {
    vi.useFakeTimers();
    const { bridge, service } = await createService();

    await service.setAutomatic(false);
    const stop = service.start();

    await vi.advanceTimersByTimeAsync(APP_UPDATE_CONFIG.firstCheckDelayMs);
    expect(service.getSnapshot().state.phase).toBe("available");
    expect(bridge.calls).not.toContain("downloadAppUpdate");

    await service.setAutomatic(true);
    await vi.waitFor(() => expect(service.getSnapshot().state.phase).toBe("ready"));

    stop();
  });
});
