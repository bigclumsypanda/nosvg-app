// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SvgExportError } from "@/Application/Documents/Export/SvgExportError";
import type { SelectedAssetExportRequest } from "@/Application/Documents/Interfaces/SelectedAssetExportRequest";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import { MOCK_ARTWORK } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { type CapturedSelectionExport, SelectionExportDialog } from "@/Views/Containers/Editor/SelectionExportDialog";
import { fixtureManifest } from "@test/TransactionFixtures";

function testRequest(): CapturedSelectionExport
{
  return {
    snapshot: {
      id: DocumentIdFactory.create(),
      revision: 3,
      manifest: fixtureManifest(),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
    },
    layerIds: [],
  };
}

async function submitExport(onExport: (request: SelectedAssetExportRequest) => Promise<void>): Promise<void>
{
  render(<SelectionExportDialog request={testRequest()} onCancel={() => undefined} onExport={onExport} />);
  await screen.findByRole("dialog");
  fireEvent.click(screen.getByTestId("export-submit"));
}

describe("selection export dialog", () => {
  it("leaves pending state with a localized error when the export rejects unexpectedly", async () => {
    const onCancel = vi.fn();
    render(<SelectionExportDialog request={testRequest()} onCancel={onCancel} onExport={() => Promise.reject(new Error("boom"))} />);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByTestId("export-submit"));

    await waitFor(() => {
      expect(screen.getByText("The export could not be completed.")).toBeInTheDocument();
    });

    expect(screen.getByTestId("export-submit")).not.toBeDisabled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("maps structured export codes to their localized text", async () => {
    await submitExport(() => Promise.reject(new SvgExportError("not wired yet", [], "layered-not-ready")));

    await waitFor(() => {
      expect(screen.getByText("Layered export for this format is not available yet.")).toBeInTheDocument();
    });
  });

  it("shows the export stage with its progress and closes once the file is written", async () => {
    const onCancel = vi.fn();
    let finish: () => void = () => undefined;
    let report: SelectedAssetExportRequest["onProgress"];

    render(
      <SelectionExportDialog
        request={testRequest()}
        onCancel={onCancel}
        onExport={(request) => {
          report = request.onProgress;

          return new Promise<void>((resolve) => {
            finish = resolve;
          });
        }}
      />,
    );

    await screen.findByRole("dialog");
    fireEvent.click(screen.getByTestId("export-submit"));

    act(() => report?.({ stage: "rendering", fraction: 0.5 }));

    expect(screen.getByTestId("export-progress")).toHaveTextContent("Rendering…50%");

    act(() => finish());

    await waitFor(() => expect(screen.getByTestId("export-progress")).toHaveTextContent("Done100%"));
    await waitFor(() => expect(onCancel).toHaveBeenCalledOnce());
  });
});
