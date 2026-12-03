// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import { PiProviderModelSettings } from "@/Views/Components/Providers/PiProviderModelSettings";
import { I18nInitializer } from "@/Views/Translations";

const MODEL: PiProviderModelSummary = {
  id: "llama3.1",
  name: "llama3.1",
  providerId: "profile-local",
  reasoning: false,
  reasoningConfig: PiReasoningConfigFactory.none(),
  imageInput: false,
  contextWindow: 128000,
  maxTokens: 8192,
  thinkingLevels: ["off"],
  isDefault: true,
  enabled: true,
  manual: false,
};

describe("PiProviderModelSettings", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("saves edited limits and a token-budget reasoning capability", async () => {
    const onSave = vi.fn<(settings: PiModelSettings) => Promise<void>>().mockResolvedValue(undefined);
    render(<PiProviderModelSettings model={MODEL} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText("Context window"), { target: { value: "4096" } });
    fireEvent.change(screen.getByLabelText("Max output tokens"), { target: { value: "1024" } });
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Reasoning" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "Token budget" }));
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Budget field" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "vLLM · thinking_token_budget" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const settings = onSave.mock.calls[0]?.[0];
    expect(settings?.contextWindow).toBe(4096);
    expect(settings?.maxOutputTokens).toBe(1024);
    expect(settings?.reasoning).toMatchObject({ mode: "budget", budgetField: "thinking_token_budget" });
  });

  it("clears a limit to unknown when the field is blank", async () => {
    const onSave = vi.fn<(settings: PiModelSettings) => Promise<void>>().mockResolvedValue(undefined);
    render(<PiProviderModelSettings model={MODEL} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText("Context window"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const settings = onSave.mock.calls[0]?.[0];
    expect(settings?.contextWindow).toBeNull();
    expect(settings?.maxOutputTokens).toBe(8192);
    expect(settings?.reasoning.mode).toBe("none");
  });
});
