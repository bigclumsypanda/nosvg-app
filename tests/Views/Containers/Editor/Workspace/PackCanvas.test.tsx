// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { PackCanvas } from "@/Views/Containers/Editor/Workspace/PackCanvas";
import { FrameLocalSpace } from "@/Views/Models/Editor/Workspace/Canvas/FrameLocalSpace";
import { WorkspaceSelectionModel } from "@/Views/Models/Editor/Workspace/WorkspaceSelectionModel";
import { I18nInitializer } from "@/Views/Translations";
import { FakeDrawingMode } from "@test/Fakes/FakeDrawingMode";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

describe("PackCanvas drawing mode", () => {
  it("offers the drawing toggle only while a frame is selected", () => {
    I18nInitializer.setup("en");
    const opened = openProjectWithFrame({});
    const current = opened.service.current();

    if (current === null) {
      throw new Error("expected a project");
    }

    const selection = WorkspaceSelectionModel.initial(current);

    const { rerender } = render(
      <PackCanvas
        drawing={FakeDrawingMode.create({ available: true })}
        project={current}
        projectFiles={opened.service}
        selection={selection}
        onSelectFrame={() => undefined}
      />,
    );

    expect(screen.getByTestId("drawing-mode-toggle")).toBeEnabled();

    rerender(
      <PackCanvas
        drawing={FakeDrawingMode.create({ available: false })}
        project={current}
        projectFiles={opened.service}
        selection={selection}
        onSelectFrame={() => undefined}
      />,
    );

    expect(screen.getByTestId("drawing-mode-toggle")).toBeDisabled();
  });

  it("puts away the vector tools while drawing", () => {
    I18nInitializer.setup("en");
    const opened = openProjectWithFrame({});
    const current = opened.service.current();

    if (current === null) {
      throw new Error("expected a project");
    }

    render(
      <PackCanvas
        drawing={FakeDrawingMode.create({ active: true, available: true })}
        project={current}
        projectFiles={opened.service}
        selection={WorkspaceSelectionModel.initial(current)}
        onSelectFrame={() => undefined}
      />,
    );

    expect(screen.queryByRole("radio", { name: "Select" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Scale" })).not.toBeInTheDocument();
    expect(screen.getByTestId("drawing-mode-toggle")).toHaveAttribute("data-state", "on");
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
  });

  it("toggles the mode from the toolbar", () => {
    I18nInitializer.setup("en");
    const opened = openProjectWithFrame({});
    const current = opened.service.current();

    if (current === null) {
      throw new Error("expected a project");
    }

    const toggle = vi.fn();

    render(
      <PackCanvas
        drawing={FakeDrawingMode.create({ available: true, toggle })}
        project={current}
        projectFiles={opened.service}
        selection={WorkspaceSelectionModel.initial(current)}
        onSelectFrame={() => undefined}
      />,
    );

    fireEvent.click(screen.getByTestId("drawing-mode-toggle"));

    expect(toggle).toHaveBeenCalledTimes(1);
  });
});

describe("PackCanvas", () => {
  it("renders one canvas surface with pointer tools and activates frames on click", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const project = service.createProject("Site");
    const packId = project.packs[0]?.id;

    if (packId === undefined) {
      throw new Error("expected one pack");
    }

    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const activeId = project.packs[0]?.frameOrder[0];

    if (activeId === undefined) {
      throw new Error("expected one frame");
    }

    FrameCrudService.createFrame(coordinator, { packId, activeFrameId: activeId });
    const current = service.current();

    if (current === null) {
      throw new Error("expected a project");
    }

    const selection = WorkspaceSelectionModel.initial(current);
    const onSelectFrame = vi.fn();
    render(<PackCanvas drawing={FakeDrawingMode.create()} project={current} projectFiles={service} selection={selection} onSelectFrame={onSelectFrame} />);

    expect(screen.getByTestId("pack-canvas-surface")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Hand" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Select" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Move" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Scale" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Fit pack" })).toHaveLength(2);
    expect(screen.getByText("100%")).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 100, clientY: 100 });

    expect(onSelectFrame).toHaveBeenCalledWith(activeId);
  });

  it("pans on hand drags without touching the selection", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const current = service.createProject("Site");
    const selection = WorkspaceSelectionModel.initial(current);
    const onSelectFrame = vi.fn();
    const onEmptyClick = vi.fn();

    render(<PackCanvas drawing={FakeDrawingMode.create()} project={current} projectFiles={service} selection={selection} onSelectFrame={onSelectFrame} onEmptyClick={onEmptyClick} />);

    const surface = screen.getByTestId("pack-canvas-surface");
    fireEvent.pointerDown(surface, { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(surface, { button: 0, buttons: 1, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(surface, { button: 0, clientX: 200, clientY: 200 });

    expect(onSelectFrame).not.toHaveBeenCalled();
    expect(onEmptyClick).not.toHaveBeenCalled();
  });

  it("leaves a press a panel splitter claimed to the splitter instead of starting a pan", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const current = service.createProject("Site");

    render(
      <PackCanvas
        drawing={FakeDrawingMode.create()}
        project={current}
        projectFiles={service}
        selection={WorkspaceSelectionModel.initial(current)}
        onSelectFrame={() => undefined}
      />,
    );

    const surface = screen.getByTestId("pack-canvas-surface");

    const claim = (event: Event): void => event.preventDefault();
    document.addEventListener("pointerdown", claim, true);
    fireEvent.pointerDown(surface, { button: 0, clientX: 4, clientY: 100 });
    document.removeEventListener("pointerdown", claim, true);

    expect(surface).not.toHaveClass("cursor-grabbing");
  });

  it("switches pointer tools from the toolbar and keyboard", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const current = service.createProject("Site");
    const selection = WorkspaceSelectionModel.initial(current);
    render(<PackCanvas drawing={FakeDrawingMode.create()} project={current} projectFiles={service} selection={selection} onSelectFrame={() => undefined} />);

    expect(screen.getByRole("radio", { name: "Hand" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("radio", { name: "Select" }));
    expect(screen.getByRole("radio", { name: "Select" })).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(window, { key: "m" });
    expect(screen.getByRole("radio", { name: "Move" })).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(window, { key: "s" });
    expect(screen.getByRole("radio", { name: "Scale" })).toHaveAttribute("aria-checked", "true");
  });

  it("clears the selection on empty workspace clicks but keeps frame hits", () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    const current = service.createProject("Site");
    const selection = WorkspaceSelectionModel.initial(current);
    const onEmptyClick = vi.fn();
    const onSelectFrame = vi.fn();

    render(<PackCanvas drawing={FakeDrawingMode.create()} project={current} projectFiles={service} selection={selection} onSelectFrame={onSelectFrame} onEmptyClick={onEmptyClick} />);

    fireEvent.pointerDown(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 5000, clientY: 5000 });
    fireEvent.pointerUp(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 5000, clientY: 5000 });

    expect(onEmptyClick).toHaveBeenCalledTimes(1);
    expect(onSelectFrame).not.toHaveBeenCalled();

    fireEvent.pointerDown(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(screen.getByTestId("pack-canvas-surface"), { button: 0, clientX: 100, clientY: 100 });

    expect(onEmptyClick).toHaveBeenCalledTimes(1);
    expect(onSelectFrame).toHaveBeenCalledTimes(1);
  });

  it("picks layers inside a frame, drills into groups and deletes from the keyboard", () => {
    I18nInitializer.setup("en");
    const { service, frameId } = openProjectWithFrame({ content: { manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK } });
    const current = service.current();
    const frame = current?.frames.find((candidate) => candidate.id === frameId);

    if (current === null || frame === undefined) {
      throw new Error("expected a content frame");
    }

    const client = (x: number, y: number) => {
      const world = FrameLocalSpace.toWorldRect(FrameLocalSpace.of(frame), { x, y, width: 0, height: 0 });

      return { clientX: world.x, clientY: world.y };
    };

    const selection = WorkspaceSelectionModel.forFrame(current, frameId);
    const onSelectLayers = vi.fn();

    const { rerender } = render(
      <PackCanvas
        drawing={FakeDrawingMode.create()}
        project={current}
        projectFiles={service}
        selection={selection}
        onSelectFrame={() => undefined}
        onSelectLayers={onSelectLayers}
      />,
    );

    const surface = screen.getByTestId("pack-canvas-surface");

    fireEvent.click(screen.getByRole("radio", { name: "Select" }));

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...client(50, 20) });
    fireEvent.pointerUp(surface, { button: 0, pointerId: 1, ...client(50, 20) });

    expect(onSelectLayers).toHaveBeenLastCalledWith(["wall"]);

    for (let press = 0; press < 2; press += 1) {
      fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...client(50, 70) });
      fireEvent.pointerUp(surface, { button: 0, pointerId: 1, ...client(50, 70) });
    }

    expect(onSelectLayers).toHaveBeenLastCalledWith(["door"]);

    rerender(
      <PackCanvas
        drawing={FakeDrawingMode.create()}
        project={current}
        projectFiles={service}
        selectedLayerIds={["door"]}
        selection={selection}
        onSelectFrame={() => undefined}
        onSelectLayers={onSelectLayers}
      />,
    );

    fireEvent.keyDown(screen.getByTestId("pack-canvas"), { key: "Delete" });

    expect(onSelectLayers).toHaveBeenLastCalledWith([]);
    expect(service.coordinator()?.adapterFor(frameId).engine.manifest.layers["door"]).toBeUndefined();
  });
});
