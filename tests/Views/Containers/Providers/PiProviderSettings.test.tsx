// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PiProviderDraft } from "@/Application/Providers/Pi/Types/PiProviderDraft";
import { PiProviderSettings } from "@/Views/Containers/Providers/PiProviderSettings";
import { I18nInitializer } from "@/Views/Translations";
import { piProviderSummary } from "@test/Fakes/FakePiAppRuntime";
import { FakePiAuthPort } from "@test/Fakes/FakePiAuthPort";
import { FakePiProviderRegistry } from "@test/Fakes/FakePiProviderRegistry";

function summaryWithOAuth()
{
  const summary = piProviderSummary({ name: "Claude", kind: "anthropic", baseUrl: "https://api.anthropic.com" });

  return {
    ...summary,
    auth: { state: "not-configured" as const, type: null },
    authMethods: [
      { id: "api_key" as const, label: "Anthropic API key", isSubscription: false },
      { id: "oauth" as const, label: "Claude Pro/Max", isSubscription: true },
    ],
  };
}

async function expandProvider(): Promise<void>
{
  fireEvent.click(await screen.findByRole("button", { name: "Models" }));
}

describe("PiProviderSettings — collapsed cards", () => {
  it("starts every provider collapsed and expands on demand", async () => {
    const registry = new FakePiProviderRegistry([piProviderSummary({ name: "OpenAI" })]);
    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);

    expect(await within(await screen.findByTestId("provider-row-profile-1")).findByText("OpenAI")).toBeInTheDocument();
    expect(screen.queryByTestId("model-table-profile-1")).not.toBeInTheDocument();

    await expandProvider();
    expect(await screen.findByTestId("model-table-profile-1")).toBeInTheDocument();
  });
});

describe("PiProviderSettings", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("renders safe provider metadata without a credential value", async () => {
    const registry = new FakePiProviderRegistry([piProviderSummary({ name: "OpenAI", authState: "configured" })]);
    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);

    expect(await within(await screen.findByTestId("provider-row-profile-1")).findByText("OpenAI")).toBeInTheDocument();
    expect(screen.getByText(/Credential configured/u)).toBeInTheDocument();
    expect(screen.queryByText(/sk-/u)).not.toBeInTheDocument();
  });

  it("runs an API-key login through the auth port", async () => {
    const registry = new FakePiProviderRegistry([piProviderSummary({ name: "OpenAI" })]);
    const authPort = new FakePiAuthPort();
    render(<PiProviderSettings providerRegistry={registry} authPort={authPort} />);

    fireEvent.click(await screen.findByTestId("provider-login-profile-1-api_key"));
    await waitFor(() => expect(authPort.logins).toHaveLength(1));
    expect(authPort.logins[0]).toMatchObject({ providerId: "profile-1", method: "api_key" });
    expect(await screen.findByText("Signed in successfully.")).toBeInTheDocument();
  });

  it("adds a known provider by its endpoint and signs in with the key typed in the form", async () => {
    const registry = new FakePiProviderRegistry([]);
    const authPort = new FakePiAuthPort();
    const drafts: PiProviderDraft[] = [];
    const keys: string[] = [];

    authPort.login = async (request) => {
      authPort.logins.push(request);
      keys.push(await request.interaction.prompt({ type: "secret", message: "key" }));

      return { status: "completed" };
    };

    registry.saveProvider = (draft) => {
      drafts.push(draft);
      const saved = piProviderSummary({ name: draft.name, kind: draft.kind, baseUrl: draft.baseUrl, authState: "not-configured" });
      registry.providers = [saved];
      registry.notify();

      return Promise.resolve(saved);
    };

    render(<PiProviderSettings providerRegistry={registry} authPort={authPort} />);

    fireEvent.click(await screen.findByRole("button", { name: "Add provider" }));
    fireEvent.click(screen.getByTestId("provider-preset-anthropic"));
    expect(screen.getByTestId("provider-form-endpoint")).toHaveTextContent("https://api.anthropic.com");
    fireEvent.change(screen.getByTestId("provider-form-key"), { target: { value: "sk-ant-typed" } });
    fireEvent.click(screen.getByTestId("provider-form-save"));

    await waitFor(() => expect(authPort.logins).toHaveLength(1));
    expect(drafts).toEqual([{ id: null, name: "Anthropic", kind: "anthropic", baseUrl: "https://api.anthropic.com" }]);
    expect(authPort.logins[0]).toMatchObject({ providerId: "profile-1", method: "api_key" });
    expect(keys).toEqual(["sk-ant-typed"]);
    expect(await screen.findByText("Signed in successfully.")).toBeInTheDocument();
  });

  it("adds a server on this computer as a local profile without a key", async () => {
    const registry = new FakePiProviderRegistry([]);
    const authPort = new FakePiAuthPort();
    const drafts: PiProviderDraft[] = [];

    registry.saveProvider = (draft) => {
      drafts.push(draft);
      const saved = piProviderSummary({ name: draft.name, kind: draft.kind, baseUrl: draft.baseUrl, authState: "configured" });
      registry.providers = [saved];
      registry.notify();

      return Promise.resolve(saved);
    };

    render(<PiProviderSettings providerRegistry={registry} authPort={authPort} />);

    fireEvent.click(await screen.findByRole("button", { name: "Add provider" }));
    fireEvent.click(screen.getByTestId("provider-preset-server"));
    fireEvent.click(screen.getByRole("button", { name: "LM Studio" }));
    fireEvent.click(screen.getByTestId("provider-form-save"));

    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts[0]).toEqual({ id: null, name: "LM Studio", kind: "local", baseUrl: "http://localhost:1234/v1" });
    expect(authPort.logins).toEqual([]);
  });

  it("hides the Claude subscription login but keeps its API key login", async () => {
    render(<PiProviderSettings providerRegistry={new FakePiProviderRegistry([summaryWithOAuth()])} authPort={new FakePiAuthPort()} />);

    expect(await screen.findByTestId("provider-login-profile-1-api_key")).toBeInTheDocument();
    expect(screen.queryByTestId("provider-login-profile-1-oauth")).not.toBeInTheDocument();
  });

  it("shows the precise unsupported state for subscription OAuth", async () => {
    const chatGpt = { ...summaryWithOAuth(), name: "ChatGPT", kind: "codex" as const };
    const registry = new FakePiProviderRegistry([chatGpt]);
    const authPort = new FakePiAuthPort();
    authPort.outcome = { status: "unsupported", reason: "oauth-requires-auth-helper", message: "no helper" };
    render(<PiProviderSettings providerRegistry={registry} authPort={authPort} />);

    fireEvent.click(await screen.findByTestId("provider-login-profile-1-oauth"));

    expect(await screen.findByText(/not available in this build/u)).toBeInTheDocument();
  });

  it("surfaces a model discovery failure from the registry", async () => {
    const registry = new FakePiProviderRegistry([piProviderSummary({ name: "Local", kind: "local" })]);

    vi.spyOn(registry, "refresh").mockResolvedValue({
      refreshedProviderIds: [],
      errors: [{ providerId: "profile-1", message: "connection refused" }],
    });

    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Refresh models" }));

    expect(await screen.findByText(/Model refresh failed: connection refused/u)).toBeInTheDocument();
  });

  it("shows advanced model settings only when the provider is not catalog-managed", async () => {
    const custom = new FakePiProviderRegistry([piProviderSummary({ name: "Custom", kind: "local", catalogManaged: false })]);
    render(<PiProviderSettings providerRegistry={custom} authPort={new FakePiAuthPort()} />);
    await expandProvider();

    fireEvent.click(await screen.findByRole("button", { name: "Advanced model settings" }));
    expect(await screen.findByTestId("model-settings-model-1")).toBeInTheDocument();
  });

  it("hides advanced model settings for a catalog-managed provider", async () => {
    const managed = new FakePiProviderRegistry([piProviderSummary({ name: "Managed", kind: "openai-compatible", catalogManaged: true })]);
    render(<PiProviderSettings providerRegistry={managed} authPort={new FakePiAuthPort()} />);

    expect(await within(await screen.findByTestId("provider-row-profile-1")).findByText("Managed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Advanced model settings" })).not.toBeInTheDocument();
  });

  it("switches a model off and back on for chat pickers", async () => {
    const registry = new FakePiProviderRegistry([piProviderSummary({ name: "OpenAI", modelId: "gpt-5" })]);
    const setModelsEnabled = vi.spyOn(registry, "setModelsEnabled");
    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);
    await expandProvider();

    const modelSwitch = await screen.findByRole("switch", { name: "Show gpt-5 in chat" });
    expect(modelSwitch).toBeChecked();

    fireEvent.click(modelSwitch);
    await waitFor(() => expect(screen.getByRole("switch", { name: "Show gpt-5 in chat" })).not.toBeChecked());
    expect(setModelsEnabled).toHaveBeenLastCalledWith("profile-1", ["gpt-5"], false);
    expect(screen.getByTestId("model-row-gpt-5")).toHaveAttribute("data-model-enabled", "false");
    expect(screen.queryByText(/of \d+ models in chat/u)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Show gpt-5 in chat" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Show gpt-5 in chat" })).toBeChecked());
  });

  it("toggles every listed model from the table header", async () => {
    const summary = piProviderSummary({ name: "OpenAI" });
    const second = { ...summary.models[0]!, id: "model-2", name: "model-2", isDefault: false };
    const registry = new FakePiProviderRegistry([{ ...summary, models: [...summary.models, second] }]);
    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);
    await expandProvider();

    const table = await screen.findByTestId("model-table-profile-1");
    fireEvent.click(within(table).getByRole("switch", { name: "Show all listed models in chat" }));

    await waitFor(() => expect(within(table).getAllByRole("switch").every((element) => element.getAttribute("aria-checked") === "false")).toBe(true));
  });

  it("makes a model the default for new chats from its star", async () => {
    const summary = piProviderSummary({ name: "OpenAI", modelId: "gpt-a" });
    const second = { ...summary.models[0]!, id: "gpt-b", name: "gpt-b", isDefault: false };
    const off = { ...summary.models[0]!, id: "gpt-off", name: "gpt-off", isDefault: false, enabled: false };
    const registry = new FakePiProviderRegistry([{ ...summary, models: [...summary.models, second, off] }]);
    render(<PiProviderSettings providerRegistry={registry} authPort={new FakePiAuthPort()} />);
    await expandProvider();

    expect(await screen.findByRole("button", { name: "Start new chats with gpt-off" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Start new chats with gpt-b" }));

    await waitFor(() => expect(within(screen.getByTestId("model-row-gpt-b")).getByText("Default")).toBeInTheDocument());
    expect(within(screen.getByTestId("model-row-gpt-a")).queryByText("Default")).not.toBeInTheDocument();
    expect(screen.getByTestId("pi-default-model")).toHaveTextContent("gpt-b");
  });
});
