import { describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import { SystemNotificationAdapter } from "@/Infrastructure/Native/Tauri/Adapters/SystemNotificationAdapter";

describe("SystemNotificationAdapter", () => {
  it("shows the entry through the native notify command when permitted", async () => {
    invokeMock.mockResolvedValueOnce(true);
    invokeMock.mockResolvedValueOnce(null);
    const adapter = SystemNotificationAdapter.create();

    await adapter.showSystemNotification({ title: "Agent finished", body: "The agent finished its run." });

    expect(invokeMock).toHaveBeenNthCalledWith(1, "plugin:notification|is_permission_granted");
    expect(invokeMock).toHaveBeenNthCalledWith(2, "app.notify", { title: "Agent finished", body: "The agent finished its run." });
    invokeMock.mockClear();
  });

  it("prompts once through the native command when undecided", async () => {
    invokeMock.mockResolvedValueOnce(false);
    invokeMock.mockResolvedValueOnce("granted");
    const adapter = SystemNotificationAdapter.create();

    await expect(adapter.ensureSystemNotificationPermission()).resolves.toBe(true);
    expect(invokeMock).toHaveBeenNthCalledWith(2, "plugin:notification|request_permission");
    invokeMock.mockClear();
  });

  it("stays silent when the prompt is denied", async () => {
    invokeMock.mockResolvedValueOnce(false);
    invokeMock.mockResolvedValueOnce("denied");
    invokeMock.mockResolvedValueOnce(false);
    invokeMock.mockResolvedValueOnce("denied");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const adapter = SystemNotificationAdapter.create();

    await expect(adapter.ensureSystemNotificationPermission()).resolves.toBe(false);
    await adapter.showSystemNotification({ title: "Agent finished", body: "done" });

    expect(invokeMock).not.toHaveBeenCalledWith("app.notify", expect.anything());
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    invokeMock.mockClear();
  });

  it("attempts the entry when the permission state cannot be read", async () => {
    invokeMock.mockRejectedValueOnce(new Error("no plugin"));
    invokeMock.mockResolvedValueOnce(null);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const adapter = SystemNotificationAdapter.create();

    await expect(adapter.ensureSystemNotificationPermission()).resolves.toBe(true);
    await expect(adapter.showSystemNotification({ title: "Agent finished", body: "done" })).resolves.toBeUndefined();

    expect(invokeMock).toHaveBeenCalledWith("app.notify", { title: "Agent finished", body: "done" });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    invokeMock.mockClear();
  });

  it("warns instead of throwing when the native entry fails", async () => {
    invokeMock.mockResolvedValueOnce(true);
    invokeMock.mockRejectedValueOnce(new Error("daemon refused"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const adapter = SystemNotificationAdapter.create();

    await expect(adapter.showSystemNotification({ title: "Agent finished", body: "done" })).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    invokeMock.mockClear();
  });
});
