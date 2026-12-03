import { describe, expect, it } from "vitest";

import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import { PiAuthSession } from "@/Views/Models/Providers/PiAuthSession";

function flush(): Promise<void>
{
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function drivingPort(script: (interaction: PiAuthInteraction) => Promise<PiAuthOutcome>): PiAuthPort
{
  return {
    getMethods: () => Promise.resolve([]),
    login: (request) => script(request.interaction),
    logout: () => Promise.resolve(),
    refresh: () => Promise.resolve({ status: "not-configured" }),
  };
}

describe("PiAuthSession", () => {
  it("surfaces an auth URL and completes", async () => {
    const session = new PiAuthSession(drivingPort((interaction) => {
      interaction.notify({ type: "auth-url", url: "https://example.com/auth", instructions: "Open it" });

      return Promise.resolve({ status: "completed" });
    }));

    const outcome = await session.start("provider", "oauth");

    expect(outcome.status).toBe("completed");

    expect(session.getSnapshot().events).toEqual([
      { type: "auth-url", url: "https://example.com/auth", instructions: "Open it" },
    ]);
  });

  it("surfaces a device code", async () => {
    const session = new PiAuthSession(drivingPort((interaction) => {
      interaction.notify({ type: "device-code", userCode: "ABCD", verificationUri: "https://example.com/device", expiresInSeconds: 300 });

      return Promise.resolve({ status: "completed" });
    }));

    await session.start("provider", "oauth");

    expect(session.getSnapshot().events[0]).toMatchObject({ type: "device-code", userCode: "ABCD" });
  });

  it("resolves a secret prompt with the submitted value", async () => {
    let received = "";

    const session = new PiAuthSession(drivingPort(async (interaction) => {
      received = await interaction.prompt({ type: "secret", message: "API key" });

      return { status: "completed" };
    }));

    const running = session.start("provider", "api_key");
    await flush();

    expect(session.getSnapshot().prompt).toMatchObject({ type: "secret", message: "API key" });
    session.submit("sk-value");
    await running;

    expect(received).toBe("sk-value");
    expect(session.getSnapshot().outcome?.status).toBe("completed");
  });

  it("resolves a select prompt", async () => {
    let received = "";

    const session = new PiAuthSession(drivingPort(async (interaction) => {
      received = await interaction.prompt({
        type: "select",
        message: "Choose a flow",
        options: [{ id: "browser", label: "Browser" }, { id: "device", label: "Device" }],
      });

      return { status: "completed" };
    }));

    const running = session.start("provider", "oauth");
    await flush();
    session.submit("device");
    await running;

    expect(received).toBe("device");
  });

  it("resolves a manual-code prompt", async () => {
    let received = "";

    const session = new PiAuthSession(drivingPort(async (interaction) => {
      received = await interaction.prompt({ type: "manual-code", message: "Paste the code" });

      return { status: "completed" };
    }));

    const running = session.start("provider", "oauth");
    await flush();
    session.submit("code-123");
    await running;

    expect(received).toBe("code-123");
  });

  it("cancels a pending prompt and reports cancelled", async () => {
    const session = new PiAuthSession(drivingPort(async (interaction) => {
      try {
        await interaction.prompt({ type: "secret", message: "API key" });
      } catch {
        return { status: "cancelled" };
      }

      return { status: "completed" };
    }));

    const running = session.start("provider", "api_key");
    await flush();
    session.cancel();
    const outcome = await running;

    expect(outcome.status).toBe("cancelled");
    expect(session.getSnapshot().prompt).toBeNull();
  });

  it("reports an unsupported outcome", async () => {
    const session = new PiAuthSession(drivingPort(() => Promise.resolve({ status: "unsupported", reason: "oauth-requires-auth-helper", message: "no helper" })));

    const outcome = await session.start("provider", "oauth");

    expect(outcome).toMatchObject({ status: "unsupported", reason: "oauth-requires-auth-helper" });
  });

  it("reports a failed outcome with a category", async () => {
    const session = new PiAuthSession(drivingPort(() => Promise.resolve({ status: "failed", category: "authentication", message: "bad key" })));

    const outcome = await session.start("provider", "api_key");

    expect(outcome).toMatchObject({ status: "failed", category: "authentication" });
  });
});
