// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import type { VectorizeEntry } from "@/Views/Hooks/Vectorize/Interfaces/VectorizeEntry";
import { useVectorizeEntry } from "@/Views/Hooks/Vectorize/useVectorizeEntry";
import { ExperimentalFeaturesProvider } from "@/Views/Providers/Experimental/experimental-features-provider";
import { I18nInitializer } from "@/Views/Translations";

import { renderWithNotifications } from "@test/render-with-notifications";
import { vectorizationHarness } from "@test/VectorizationFixtures";

describe("useVectorizeEntry", () => {
  it("offers outline tracing only while it is switched on, and hands a layer's picture to the agent as a request", async () => {
    await I18nInitializer.apply("en");
    Object.assign(URL, { createObjectURL: () => "blob:vectorize", revokeObjectURL: () => undefined });

    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const experiments = new ExperimentalFeatureStore(PreferencesServiceFactory.create(persistence.preferences));
    const { context, calls } = vectorizationHarness();
    const draft = vi.fn();
    const entry: { current: VectorizeEntry | null } = { current: null };

    function Harness()
    {
      entry.current = useVectorizeEntry({
        vectorizer: () => ({ context, isCurrent: () => true }),
        layerEditing: { blockedReason: () => null, edit: () => undefined },
        activeFrameId: null,
        showCanvas: () => undefined,
        selectFrame: () => undefined,
        draft,
        onChanged: () => undefined,
      });

      return entry.current.dialog;
    }

    renderWithNotifications(
      <ExperimentalFeaturesProvider store={experiments}>
        <Harness />
      </ExperimentalFeaturesProvider>,
    );

    expect(entry.current?.openFile).toBeUndefined();
    expect(entry.current?.layerEditing.vectorize).toBeUndefined();

    await act(() => experiments.setEnabled("assistedVectorization", true));

    const vectorize = entry.current?.layerEditing.vectorize;

    expect(vectorize?.available("frame-1", "photo")).toBe(true);
    expect(vectorize?.available("frame-1", "missing")).toBe(false);

    expect(entry.current?.openFile).toBeDefined();

    act(() => vectorize?.open("frame-1", "photo"));

    await waitFor(() => expect(screen.getByTestId("vectorize-dialog")).toBeVisible());

    await waitFor(() => expect(calls).toContain("analyze"));

    const traced = calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Ask the agent" }));

    expect(draft).toHaveBeenCalledWith(["Trace the outlines of", { type: "layer", id: "frame-1::photo", label: "Photo", description: "Photo" }, expect.stringContaining("keeping the traced form")]);
    expect(calls.slice(traced)).toEqual(["analyze"]);
  });
});
