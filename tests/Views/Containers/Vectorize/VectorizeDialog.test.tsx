// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { VectorizeAnalyzeRequest } from "@/Application/Ports/Interfaces/VectorizeAnalyzeRequest";
import { VectorizeDialog } from "@/Views/Containers/Vectorize/VectorizeDialog";
import { I18nInitializer } from "@/Views/Translations";

import { PICTURE, vectorizationHarness } from "@test/VectorizationFixtures";

describe("VectorizeDialog", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
    Object.assign(URL, { createObjectURL: () => "blob:vectorize", revokeObjectURL: () => undefined });
  });

  it("traces again when a control changes and imports the preview as layers", async () => {
    const { context, engine, calls, renders } = vectorizationHarness();
    const onImported = vi.fn();

    render(
      <VectorizeDialog
        activeFrameId="frame-1"
        target={{ kind: "file", file: PICTURE }}
        vectorizer={() => ({ context, isCurrent: () => true })}
        onAskAgent={() => undefined}
        onClose={() => undefined}
        onImported={onImported}
      />,
    );

    await waitFor(() => expect(screen.getByTestId("vectorize-stats").textContent).toContain("14 regions"));

    calls.length = 0;
    fireEvent.click(screen.getByTestId("vectorize-transparent"));

    await waitFor(() => expect(calls).toContain("analyze"));
    await waitFor(() => expect(screen.getByTestId("vectorize-import")).toBeEnabled());

    fireEvent.click(screen.getByTestId("vectorize-import"));

    await waitFor(() => expect(onImported).toHaveBeenCalledWith("frame-1"));

    expect(renders.every((request) => request.background?.kind === "transparent")).toBe(true);
    expect(Object.values(engine.manifest.layers).map((layer) => layer.name)).toContain("Traced outlines");
  });

  it("does not import the last preview once a retrace failed", async () => {
    const { context } = vectorizationHarness();
    const engine = { ...context.engine, analyzeVectorization: vi.fn((request: VectorizeAnalyzeRequest) => context.engine.analyzeVectorization(request)) };

    render(
      <VectorizeDialog
        activeFrameId="frame-1"
        target={{ kind: "file", file: PICTURE }}
        vectorizer={() => ({ context: { ...context, engine }, isCurrent: () => true })}
        onAskAgent={() => undefined}
        onClose={() => undefined}
        onImported={() => undefined}
      />,
    );

    await waitFor(() => expect(screen.getByTestId("vectorize-import")).toBeEnabled());

    engine.analyzeVectorization.mockRejectedValueOnce(new Error("the engine stopped"));
    fireEvent.click(screen.getByTestId("vectorize-transparent"));

    await waitFor(() => expect(screen.getByTestId("vectorize-stats").textContent).toContain("the engine stopped"));

    expect(screen.getByTestId("vectorize-import")).toBeDisabled();
  });
});
