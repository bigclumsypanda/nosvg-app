// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AgentFeaturesSection } from "@/Views/Containers/Projects/AgentFeaturesSection";
import { ExperimentalFeaturesProvider } from "@/Views/Providers/Experimental/experimental-features-provider";
import { I18nInitializer } from "@/Views/Translations";

describe("AgentFeaturesSection", () => {
  it("starts outline tracing off and switches it on for the session and the next launch", async () => {
    await I18nInitializer.apply("en");
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());

    expect((await persistence.init()).kind).toBe("ready");

    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    const store = new ExperimentalFeatureStore(preferences);

    render(
      <ExperimentalFeaturesProvider store={store}>
        <AgentFeaturesSection />
      </ExperimentalFeaturesProvider>,
    );

    const toggle = screen.getByRole("switch", { name: "Outline tracing" });

    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);

    await waitFor(async () => {
      expect(await preferences.getExperimentalFeatures()).toEqual({ assistedVectorization: true });
    });

    expect(toggle).toBeChecked();
    expect(store.gate.isEnabled("assistedVectorization")).toBe(true);
  });
});
