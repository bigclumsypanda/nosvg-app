// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NewDocumentDialog } from "@/Views/Containers/Documents/NewDocumentDialog";
import { I18nInitializer } from "@/Views/Translations";

function renderNewDocumentDialog()
{
  const onCreate = vi.fn();
  const view = render(<NewDocumentDialog project={null} onCancel={() => undefined} onCreate={onCreate} />);

  return { ...view, onCreate };
}

describe("NewDocumentDialog", () => {
  it("opens ready to create a localized untitled 1024 pixel document", () => {
    I18nInitializer.setup("en");
    const { onCreate } = renderNewDocumentDialog();

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Untitled asset");
    expect(screen.getByLabelText("Width (px)")).toHaveValue(1024);
    expect(screen.getByLabelText("Height (px)")).toHaveValue(1024);
    expect(screen.getByTestId("new-document-preset-1024x1024")).toHaveAttribute("data-state", "on");

    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);

    expect(onCreate).toHaveBeenCalledWith({
      name: "Untitled asset",
      defaultName: "Untitled asset",
      width: 1024,
      height: 1024,
      units: "px",
    });
  });

  it("keeps preset dimensions in sync and switches to custom on editing", () => {
    I18nInitializer.setup("en");
    renderNewDocumentDialog();

    fireEvent.click(screen.getByRole("radio", { name: "1920 × 1080" }));
    expect(screen.getByLabelText("Width (px)")).toHaveValue(1920);
    expect(screen.getByLabelText("Height (px)")).toHaveValue(1080);

    fireEvent.change(screen.getByLabelText("Width (px)"), { target: { value: "1400" } });
    expect(screen.getByTestId("new-document-preset-custom")).toHaveAttribute("data-state", "on");

    fireEvent.click(screen.getByRole("radio", { name: "512 × 512" }));
    expect(screen.getByLabelText("Width (px)")).toHaveValue(512);
    expect(screen.getByLabelText("Height (px)")).toHaveValue(512);
  });

  it("rejects fractional dimensions before creating a document", () => {
    I18nInitializer.setup("en");
    const { onCreate } = renderNewDocumentDialog();

    fireEvent.change(screen.getByLabelText("Width (px)"), { target: { value: "1.5" } });
    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole width in pixels (1 or more).");
    expect(onCreate).not.toHaveBeenCalled();
  });
});
