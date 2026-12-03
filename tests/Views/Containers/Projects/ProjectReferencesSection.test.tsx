// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";
import { ProjectReferencesSection } from "@/Views/Containers/Projects/ProjectReferencesSection";
import { ReferenceImageDecodeError } from "@/Views/Models/Projects/References/ReferenceImageDecodeError";
import { ReferenceImageNormalizer } from "@/Views/Models/Projects/References/ReferenceImageNormalizer";
import { I18nInitializer } from "@/Views/Translations";

import { MemoryProjectAccessor } from "@test/Fakes/MemoryProjectAccessor";
import { pngImage } from "@test/Fakes/ReferenceImageFixtures";

function setup(readClipboardImage?: () => Promise<{ readonly png: Uint8Array; readonly width: number; readonly height: number } | null>)
{
  const accessor = new MemoryProjectAccessor();
  let id = 0;
  const service = new ProjectReferenceLibraryService(accessor, { now: () => "2026-09-17T00:00:00.000Z", newId: () => `ref-${++id}` });
  const notices: (string | null)[] = [];

  const view = render(
    <ProjectReferencesSection
      revision={accessor.project}
      service={service}
      {...(readClipboardImage === undefined ? {} : { readClipboardImage })}
      onError={() => undefined}
      onNotice={(message) => notices.push(message)}
    />,
  );

  const rerender = (): void => {
    view.rerender(<ProjectReferencesSection revision={accessor.project} service={service} onError={() => undefined} onNotice={(message) => notices.push(message)} />);
  };

  return { accessor, service, notices, rerender };
}

function chooseFile(): void
{
  fireEvent.change(screen.getByTestId("reference-image-input"), { target: { files: [new File(["x"], "cat.webp", { type: "image/webp" })] } });
}

describe("ProjectReferencesSection", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
    vi.restoreAllMocks();
    Object.assign(URL, { createObjectURL: () => "blob:reference", revokeObjectURL: () => undefined });
  });

  it("is off by default and toggles the library", () => {
    const { service, rerender } = setup();

    const toggle = screen.getByRole("switch", { name: "Enable references" });
    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/no tokens are spent/u)).toBeInTheDocument();

    fireEvent.click(toggle);
    rerender();

    expect(service.isEnabled()).toBe(true);
    expect(screen.getByRole("switch", { name: "Enable references" })).toBeChecked();
  });

  it("creates a reference from a chosen file after converting it", async () => {
    const normalize = vi.spyOn(ReferenceImageNormalizer, "normalize").mockResolvedValue(pngImage());
    const { service, notices, rerender } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    expect(within(screen.getByTestId("reference-editor")).queryByRole("alert")).not.toBeInTheDocument();

    chooseFile();
    await waitFor(() => expect(normalize).toHaveBeenCalledTimes(1));
    await screen.findByText(/32×24/u);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Cat style" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Warm cartoon cat" } });
    fireEvent.click(screen.getByTestId("reference-save"));
    rerender();

    expect(service.state().items).toMatchObject([{ name: "Cat style", description: "Warm cartoon cat" }]);
    expect(notices).toContain("Reference saved.");
    expect(screen.queryByTestId("reference-editor")).not.toBeInTheDocument();
    expect(screen.getByTestId("reference-list")).toHaveTextContent("Cat style");
    expect(screen.getByTestId("reference-usage")).toHaveTextContent("1 of 32");
  });

  it("shows validation only after a save attempt and focuses the first invalid field", () => {
    const { service } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    fireEvent.click(screen.getByTestId("reference-save"));

    expect(screen.getByText("Add an image.")).toBeInTheDocument();
    expect(screen.getByText("Enter a name.")).toBeInTheDocument();
    expect(screen.getByTestId("reference-image-picker")).toHaveFocus();
    expect(service.state().items).toHaveLength(0);
  });

  it("reports an unreadable file and an empty clipboard", async () => {
    vi.spyOn(ReferenceImageNormalizer, "normalize").mockRejectedValue(new ReferenceImageDecodeError("bad"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    setup(() => Promise.resolve(null));

    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    chooseFile();
    expect(await screen.findByText("This file is not an image NoSVG can read.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Paste" }));
    expect(await screen.findByText("The clipboard has no image.")).toBeInTheDocument();
  });

  it("pastes an image from the native clipboard on any keyboard layout, focused or not", async () => {
    const normalize = vi.spyOn(ReferenceImageNormalizer, "normalize").mockResolvedValue(pngImage());
    setup(() => Promise.resolve({ png: pngImage().bytes, width: 32, height: 24 }));

    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    const picker = screen.getByTestId("reference-image-picker");
    expect(picker).toHaveFocus();

    fireEvent.keyDown(picker, { key: "м", code: "KeyV", ctrlKey: true });
    await waitFor(() => expect(normalize).toHaveBeenCalledTimes(1));
    expect(normalize.mock.calls[0]?.[0].type).toBe("image/png");

    picker.blur();
    fireEvent.keyDown(document.body, { key: "v", code: "KeyV", ctrlKey: true });
    await waitFor(() => expect(normalize).toHaveBeenCalledTimes(2));
  });

  it("edits the text of a reference without replacing its image, and deletes it", () => {
    const { service, rerender } = setup();
    service.create({ name: "Owl", description: "", image: pngImage() });
    rerender();

    fireEvent.click(screen.getByRole("button", { name: "Edit reference" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Brown owl" } });
    fireEvent.click(screen.getByTestId("reference-save"));
    rerender();

    expect(service.state().items[0]).toMatchObject({ name: "Brown owl", byteSize: pngImage().bytes.byteLength });

    fireEvent.click(screen.getByRole("button", { name: "Delete reference" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    rerender();

    expect(service.state().items).toHaveLength(0);
  });

  it("moves a reference with the row buttons and disables them at the edges", () => {
    const { service, rerender } = setup();
    service.create({ name: "First", description: "", image: pngImage() });
    service.create({ name: "Second", description: "", image: pngImage() });
    rerender();

    const [firstUp, secondUp] = screen.getAllByRole("button", { name: "Move up" });
    const [, secondDown] = screen.getAllByRole("button", { name: "Move down" });
    expect(firstUp).toBeDisabled();
    expect(secondDown).toBeDisabled();

    fireEvent.click(secondUp!);
    rerender();

    expect(service.state().items.map((item) => item.name)).toEqual(["Second", "First"]);
  });
});
