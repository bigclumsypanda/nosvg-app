// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DrawingTextInput } from "@/Views/Components/Editor/Drawing/DrawingTextInput";
import { I18nInitializer } from "@/Views/Translations";

function renderInput(handlers: { readonly onCommit?: () => void; readonly onCancel?: () => void } = {})
{
  I18nInitializer.setup("en");
  const onCommit = vi.fn(handlers.onCommit);
  const onCancel = vi.fn(handlers.onCancel);
  render(<DrawingTextInput color="#111827" fontSizePx={24} x={40} y={80} onCancel={onCancel} onCommit={onCommit} />);

  return { field: screen.getByTestId("drawing-text-input"), onCommit, onCancel };
}

describe("DrawingTextInput", () => {
  it("commits what was typed on Enter", () => {
    const { field, onCommit } = renderInput();
    fireEvent.change(field, { target: { value: "Needs a guard" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(onCommit).toHaveBeenCalledWith("Needs a guard");
  });

  it("abandons the label on Escape", () => {
    const { field, onCancel, onCommit } = renderInput();
    fireEvent.change(field, { target: { value: "oops" } });
    fireEvent.keyDown(field, { key: "Escape" });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits when focus leaves, so a click elsewhere never loses the label", () => {
    const { field, onCommit } = renderInput();
    fireEvent.change(field, { target: { value: "note" } });
    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledWith("note");
  });

  it("sits on the baseline it was clicked at and matches the label's size", () => {
    const { field } = renderInput();

    expect(field).toHaveStyle({ left: "40px", top: "56px", fontSize: "24px" });
  });
});
