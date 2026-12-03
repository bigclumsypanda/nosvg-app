import { describe, expect, it } from "vitest";

import { StartupService } from "@/Application/Bootstrap/Models/StartupService";
import { DEFAULT_METADATA } from "@/Infrastructure/Native/Mock/Config/MockBridgeConfig";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("startup service (application logic against a mocked native runtime)", () => {
  it("reaches ready when the native runtime reports healthy", async () => {
    const bridge = new MockNativeBridge();
    const result = await StartupService.run(bridge);

    expect(result.status).toBe("ready");
    expect(result.appInfo?.name).toBe("NoSVG");
    expect(result.appInfo?.version).toBe(DEFAULT_METADATA.version);
    expect(result.health?.ok).toBe(true);
    expect(bridge.calls).toEqual(["getAppMetadata", "getAppHealth"]);
  });

  it("surfaces a structured error when a native startup check fails", async () => {
    const bridge = new MockNativeBridge({
      health: {
        ok: false,
        checks: [{ id: "app-data-dir", ok: false, detail: "disk full" }],
      },
    });

    const result = await StartupService.run(bridge);

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("native.health_failed");
    expect(result.error?.detail).toContain("disk full");
  });

  it("surfaces a structured error when the native runtime is unreachable", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("IPC channel closed");

    const result = await StartupService.run(bridge);

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("native.unavailable");
    expect(result.error?.detail).toContain("IPC channel closed");
  });

  it("never rejects: startup failures are always diagnosable results", async () => {
    const bridge = new MockNativeBridge({ health: { ok: false, checks: [] } });
    const result = await StartupService.run(bridge);
    expect(result.status).toBe("failed");
    expect(result.error).toBeDefined();
  });
});
