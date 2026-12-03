// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { InspectorPanel } from "@/Views/Containers/Editor/InspectorPanel";
import { FrameSettingsPanel } from "@/Views/Containers/Editor/Workspace/FrameSettingsPanel";
import { I18nInitializer } from "@/Views/Translations";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

describe("Frame settings and context-aware inspector", () => {
  it("renames frames and toggles backgrounds without touching the stable id", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    const frame = service.current()?.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const onChanged = vi.fn();
    render(<FrameSettingsPanel frame={frame} projectFiles={service} onChanged={onChanged} />);

    const name = screen.getByLabelText("Frame name");
    fireEvent.change(name, { target: { value: "Hero" } });
    fireEvent.blur(name);

    expect(service.current()?.frames[0]?.name).toBe("Hero");
    expect(service.current()?.frames[0]?.id).toBe(frame.id);
    expect(onChanged).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Transparent" }));

    expect(service.current()?.frames[0]?.background).toEqual({ mode: "transparent" });
  });

  it("exports the whole frame from the frame surface", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    const frame = service.current()?.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const onExport = vi.fn();
    render(<FrameSettingsPanel frame={frame} projectFiles={service} onChanged={() => undefined} onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: "Export frame…" }));

    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it("offers no frame export when nothing can serve one", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    const frame = service.current()?.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    render(<FrameSettingsPanel frame={frame} projectFiles={service} onChanged={() => undefined} />);

    expect(screen.queryByTestId("frame-export-button")).not.toBeInTheDocument();
  });

  it("picks the background color through the swatch popover and commits once on close", async () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    const frame = service.current()?.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const onChanged = vi.fn();
    render(<FrameSettingsPanel frame={frame} projectFiles={service} onChanged={onChanged} />);

    fireEvent.click(screen.getByRole("button", { name: "Background color picker" }));
    const saturation = await screen.findByRole("slider", { name: "Color" });

    vi.spyOn(saturation, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 100,
      bottom: 100,
      width: 100,
      height: 100,
      toJSON: () => undefined,
    });

    fireEvent.mouseDown(saturation, { buttons: 1, clientX: 0, clientY: 100 });
    expect(screen.getByLabelText("Background color", { selector: "input" })).toHaveValue("#000000");
    expect(service.current()?.frames[0]?.background).toEqual({ mode: "solid", color: "#ffffff" });
    expect(onChanged).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: "Escape" });
    await screen.findByLabelText("Background color", { selector: "input" });

    expect(service.current()?.frames[0]?.background).toEqual({ mode: "solid", color: "#000000" });
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("follows external frame changes while the panel is not being edited", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    const frame = service.current()?.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const { rerender } = render(<FrameSettingsPanel frame={frame} projectFiles={service} onChanged={() => undefined} />);
    expect(screen.getByLabelText("Width")).toHaveValue("800");

    const resized = service.current()?.frames[0];

    if (resized === undefined) {
      throw new Error("expected one frame");
    }

    rerender(<FrameSettingsPanel frame={{ ...resized, rect: { ...resized.rect, width: 892, height: 669 } }} projectFiles={service} onChanged={() => undefined} />);

    expect(screen.getByLabelText("Width")).toHaveValue("892");
    expect(screen.getByLabelText("Height")).toHaveValue("669");
  });

  it("shows frame settings for the active frame and a pack summary otherwise", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const project = service.createProject("Site");
    const pack = project.packs[0];
    const frame = project.frames[0];

    if (pack === undefined || frame === undefined) {
      throw new Error("expected one pack and frame");
    }

    const frameMode = render(
      <InspectorPanel
        activeFrame={service.current()?.frames[0] ?? null}
        activePack={pack}
        projectFiles={service}
        selectedIds={[]}
        session={null}
        onWorkspaceChanged={() => undefined}
      />,
    );

    expect(frameMode.getByTestId("frame-settings-panel")).toBeInTheDocument();
    expect(frameMode.queryByTestId("frame-export-button")).not.toBeInTheDocument();
    frameMode.unmount();

    render(
      <InspectorPanel
        activeFrame={null}
        activePack={pack}
        selectedIds={[]}
        session={null}
        onOpenProjectSettings={() => undefined}
      />,
    );

    expect(screen.getByTestId("pack-summary-panel")).toBeInTheDocument();
  });
});
