// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { InspectorPanel } from "@/Views/Containers/Editor/InspectorPanel";
import { I18nInitializer } from "@/Views/Translations";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

const ARTWORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="layer"><rect x="10" y="20" width="30" height="40" fill="#fff"/></g></svg>';

const MULTI_ARTWORK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="first" opacity="0.4"><rect x="10" y="20" width="30" height="40" fill="#fff"/></g><g data-nosvg-id="second" opacity="0.8"><rect x="60" y="20" width="20" height="20" fill="#000"/></g></svg>';

const PARAMETER_ARTWORK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="layer"><rect id="body" x="10" y="20" width="30" height="40" fill="#112233"/><text id="caption">Hello</text></g></svg>';

const PARAMETER_DEFINITIONS: readonly ParameterDef[] = [
  {
    id: "body-color",
    name: "Body color",
    kind: "color",
    default: "#112233",
    bindings: [{ kind: "attribute", element: "body", attribute: "fill" }],
  },
  {
    id: "opacity",
    name: "Body opacity",
    kind: "opacity",
    default: 0.5,
    constraints: { min: 0, max: 1, step: 0.1 },
    bindings: [{ kind: "attribute", element: "body", attribute: "opacity" }],
  },
  {
    id: "width",
    name: "Body width",
    kind: "number",
    default: 30,
    constraints: { min: 10, max: 60, step: 10 },
    bindings: [{ kind: "attribute", element: "body", attribute: "width" }],
  },
  {
    id: "visible",
    name: "Visible",
    kind: "boolean",
    default: true,
    bindings: [{ kind: "attribute", element: "layer", attribute: "display" }],
  },
  {
    id: "mode",
    name: "Mode",
    kind: "enum",
    default: "normal",
    constraints: { options: ["normal", "compact"] },
    bindings: [{ kind: "attribute", element: "layer", attribute: "visibility" }],
  },
  {
    id: "caption",
    name: "Caption",
    kind: "text",
    default: "Hello",
    bindings: [{ kind: "text", element: "caption" }],
  },
];

function createInspectorSession(options: {
  readonly locked?: boolean;
  readonly artwork?: string;
  readonly layers?: Record<
    string,
    {
      readonly name: string;
      readonly locked?: boolean;
      readonly params?: readonly ParameterDef[];
    }
  >;
} = {}): EditorSession
{
  const engine = new TransactionEngine({
    manifest: {
      format: { id: "nosvg/document", version: 1 },
      document: {
        uuid: "inspector-test",
        name: "Inspector test",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      canvas: {
        viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
        width: 100,
        height: 100,
        preserveAspectRatio: "xMidYMid meet",
        units: "px",
      },
      layers: options.layers ?? { layer: { name: "Layer", locked: options.locked ?? false } },
    },
    artwork: options.artwork ?? ARTWORK,
    preview: null,
    references: {},
  });

  return {
    engine,
    subscribe(listener)
    {
      return engine.subscribe(() => listener());
    },
  } as EditorSession;
}

function createFrameHarness()
{
  const projectFiles = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
  projectFiles.createProject("Site");

  const coordinator = () => {
    const value = projectFiles.coordinator();

    if (value === null) {
      throw new Error("expected a coordinator");
    }

    return value;
  };

  const pack = coordinator().state.packs[0];
  const frame = coordinator().state.frames[0];

  if (pack === undefined || frame === undefined) {
    throw new Error("expected one pack and frame");
  }

  return {
    projectFiles,
    coordinator,
    pack,
    frame,
    frameState: () => {
      const current = coordinator().state.frames.find((candidate) => candidate.id === frame.id);

      if (current === undefined) {
        throw new Error("expected the frame");
      }

      return current;
    },
  };
}

describe("InspectorPanel", () => {
  it("renders numeric bounds for the selected semantic root", () => {
    I18nInitializer.setup("en");
    render(<InspectorPanel selectedIds={["layer"]} session={createInspectorSession()} />);

    expect(screen.getByLabelText("X")).toHaveValue(10);
    expect(screen.getByLabelText("Y")).toHaveValue(20);
    expect(screen.getByLabelText("Width")).toHaveValue(30);
    expect(screen.getByLabelText("Height")).toHaveValue(40);
  });

  it("offers the shared selection export entry point", () => {
    I18nInitializer.setup("en");
    const onExportSelection = vi.fn();

    render(
      <InspectorPanel
        onExportSelection={onExportSelection}
        selectedIds={["layer"]}
        session={createInspectorSession()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Export selection" }));
    expect(onExportSelection).toHaveBeenCalledWith(["layer"]);
  });

  it("renders each declarative parameter kind without parameter-name-specific UI code", () => {
    I18nInitializer.setup("en");

    render(
      <InspectorPanel
        selectedIds={["layer"]}
        session={createInspectorSession({
          artwork: PARAMETER_ARTWORK,
          layers: { layer: { name: "Layer", params: PARAMETER_DEFINITIONS } },
        })}
      />,
    );

    expect(screen.getByTestId("semantic-parameter-body-color")).toHaveAttribute("data-parameter-kind", "color");
    expect(screen.getByLabelText("Body color")).toHaveValue("#112233");
    expect(screen.getByLabelText("Body opacity scrubber")).toBeInTheDocument();
    expect(screen.getByLabelText("Body width")).toHaveValue(30);
    expect(screen.getByLabelText("Visible")).toHaveAttribute("role", "switch");
    expect(screen.getByLabelText("Mode: normal")).toBeInTheDocument();
    expect(screen.getByLabelText("Caption")).toHaveValue("Hello");
  });

  it("applies a multi-target parameter and undoes it as one transaction", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="layer"><rect id="first-body" width="10" height="10" fill="#111111"/><rect id="second-body" x="20" width="10" height="10" fill="#222222"/></g></svg>',
      layers: {
        layer: {
          name: "Layer",
          params: [
            {
              ...PARAMETER_DEFINITIONS[0]!,
              bindings: [
                { kind: "attribute", element: "first-body", attribute: "fill" },
                { kind: "attribute", element: "second-body", attribute: "fill" },
              ],
            },
          ],
        },
      },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    expect(screen.getByText("Mixed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
    const color = screen.getByLabelText("Body color");
    fireEvent.change(color, { target: { value: "#aabbcc" } });
    fireEvent.blur(color);

    expect(session.engine.revision).toBe(2);
    expect(session.engine.artwork).toContain('id="first-body" width="10" height="10" fill="#aabbcc"');
    expect(session.engine.artwork).toContain('id="second-body" x="20" width="10" height="10" fill="#aabbcc"');
    expect(session.engine.undoEntries()).toHaveLength(1);
    session.engine.undo();
    expect(session.engine.artwork).toContain('fill="#111111"');
    expect(session.engine.artwork).toContain('fill="#222222"');
  });

  it("previews typed values live and commits the whole edit as one undo step", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: { layer: { name: "Layer", params: PARAMETER_DEFINITIONS } },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const opacity = screen.getByLabelText("Body opacity");
    fireEvent.change(opacity, { target: { value: "0.7" } });
    expect(session.engine.previewArtwork).toContain('opacity="0.7"');
    expect(session.engine.artwork).not.toContain('opacity="0.7"');
    fireEvent.change(opacity, { target: { value: "0.9" } });
    fireEvent.blur(opacity);

    expect(session.engine.revision).toBe(2);
    expect(session.engine.undoEntries()).toHaveLength(1);
    expect(session.engine.artwork).toContain('opacity="0.9"');
    expect(session.engine.artwork).toContain('fill="#112233"');
  });

  it("commits a dangling preview of one parameter before another parameter is edited", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: { layer: { name: "Layer", params: PARAMETER_DEFINITIONS } },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    fireEvent.change(screen.getByLabelText("Body opacity"), { target: { value: "0.3" } });
    fireEvent.keyDown(screen.getByLabelText("Body width scrubber"), { key: "ArrowRight" });

    expect(screen.getByTestId("semantic-parameter-width")).toHaveAttribute("data-parameter-status", "valid");
    expect(screen.getByTestId("semantic-parameter-opacity")).toHaveAttribute("data-parameter-status", "valid");
    expect(session.engine.artwork).toContain('opacity="0.3"');
    expect(session.engine.artwork).toContain('width="40"');
    expect(session.engine.undoEntries()).toHaveLength(2);

    act(() => {
      session.engine.undo();
      session.engine.undo();
    });

    expect(screen.getByLabelText("Body opacity")).toHaveValue(0.5);
    expect(screen.getByLabelText("Body width")).toHaveValue(30);
  });

  it("uses a numeric slider step and keeps the slider on the last valid value", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: {
        layer: {
          name: "Layer",
          params: [
            {
              id: "opacity",
              name: "Body opacity",
              kind: "opacity",
              default: 0.5,
              constraints: { min: 0, max: 1 },
              bindings: [{ kind: "attribute", element: "body", attribute: "opacity" }],
            },
          ],
        },
      },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const scrubber = screen.getByLabelText("Body opacity scrubber");
    expect(scrubber).toHaveAttribute("aria-valuenow", "0.5");

    fireEvent.change(screen.getByLabelText("Body opacity"), { target: { value: "abc" } });
    expect(scrubber).toHaveAttribute("aria-valuenow", "0.5");

    fireEvent.blur(screen.getByLabelText("Body opacity"));
    fireEvent.keyDown(scrubber, { key: "ArrowRight" });
    expect(session.engine.artwork).toContain('opacity="0.51"');
  });

  it("renders a select for enums with many options and commits one transaction", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: {
        layer: {
          name: "Layer",
          params: [
            {
              id: "style",
              name: "Style",
              kind: "enum",
              default: "a",
              constraints: { options: ["a", "b", "c", "d", "e"] },
              bindings: [{ kind: "attribute", element: "layer", attribute: "visibility" }],
            },
          ],
        },
      },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const select = screen.getByRole("combobox", { name: "Style" });
    expect(screen.queryByLabelText("Style: a")).not.toBeInTheDocument();

    fireEvent.keyDown(select, { key: "Enter" });
    expect(screen.getAllByRole("option")).toHaveLength(5);
    fireEvent.click(screen.getByRole("option", { name: "d" }));

    expect(session.engine.revision).toBe(2);
    expect(session.engine.undoEntries()).toHaveLength(1);
    expect(session.engine.artwork).toContain('visibility="d"');
  });

  it("shows the controls of nested layers under their names when a group is selected", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="house"><g data-nosvg-id="door"><rect id="door-body" x="10" y="20" width="30" height="40" fill="#112233"/></g></g></svg>',
      layers: {
        house: { name: "House" },
        door: {
          name: "Front door",
          params: [{ id: "door-color", name: "Door color", kind: "color", default: "#112233", bindings: [{ kind: "attribute", element: "door-body", attribute: "fill" }] }],
        },
      },
    });

    render(<InspectorPanel selectedIds={["house"]} session={session} />);

    expect(screen.getByTestId("parameter-group-door")).toHaveTextContent("Front door");
    fireEvent.change(screen.getByLabelText("Door color"), { target: { value: "#FF0000" } });
    fireEvent.blur(screen.getByLabelText("Door color"));

    expect(session.engine.artwork).toContain('fill="#FF0000"');
  });

  it("toggles the color picker from the field and coalesces scrubbing into one undo step", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: { layer: { name: "Layer", params: [PARAMETER_DEFINITIONS[0]!] } },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);
    fireEvent.click(screen.getByLabelText("Body color"));

    const hue = screen.getByLabelText("Hue");
    fireEvent.keyDown(hue, { keyCode: 39, which: 39 });
    expect(session.engine.previewArtwork).not.toBe(session.engine.artwork);
    expect(session.engine.previewArtwork).not.toContain('fill="#112233"');
    expect(session.engine.revision).toBe(1);
    expect(session.engine.undoEntries()).toHaveLength(0);

    fireEvent.keyUp(hue, { keyCode: 39, which: 39 });

    expect(session.engine.revision).toBe(2);
    expect(session.engine.undoEntries()).toHaveLength(1);
    expect(session.engine.artwork).not.toContain('fill="#112233"');
    expect(session.engine.artwork).toContain('fill="#');

    fireEvent.click(screen.getByLabelText("Body color"));

    expect(screen.queryByLabelText("Hue")).not.toBeInTheDocument();
  });

  it("disables broken parameter bindings and exposes a repair diagnostic", async () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: PARAMETER_ARTWORK,
      layers: {
        layer: {
          name: "Layer",
          params: [PARAMETER_DEFINITIONS[0]!],
        },
      },
    });

    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    session.engine.submit({
      source: "ai",
      baseRevision: session.engine.revision,
      operations: [
        {
          type: "replace_subtree",
          targetId: "layer",
          subtreeXml: '<g data-nosvg-id="layer"><rect id="replacement" width="30" height="40" fill="#112233"/></g>',
        },
      ],
    });

    expect(session.engine.parameterDiagnostics()).toHaveLength(1);
    await waitFor(() => expect(screen.getByLabelText("Body color")).toBeDisabled());
    expect(screen.getByText("This parameter cannot be edited because its binding target is missing or invalid.")).toBeInTheDocument();
    expect(session.engine.revision).toBe(2);
  });

  it("renders an AI-added parameter after a transaction without reopening the Inspector", async () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession({ artwork: PARAMETER_ARTWORK });
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    expect(screen.queryByTestId("semantic-parameter-caption")).not.toBeInTheDocument();

    session.engine.submit({
      source: "ai",
      baseRevision: session.engine.revision,
      operations: [
        {
          type: "set_parameter_definitions",
          layerId: "layer",
          parameters: [PARAMETER_DEFINITIONS[5]!],
        },
      ],
    });

    await waitFor(() => expect(screen.getByLabelText("Caption")).toHaveValue("Hello"));
  });

  it("commits a width edit as one transform transaction", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const width = screen.getByLabelText("Width");
    fireEvent.change(width, { target: { value: "60" } });
    fireEvent.blur(width);

    expect(session.engine.revision).toBe(2);
    const artwork = session.engine.treeState().artwork;
    const bounds = BoundsMeasure.forSelection(artwork, { paths: [[0]] }).bounds;
    expect(bounds?.width).toBeCloseTo(60);
    const layer = SvgNavigation.findByManagedId(artwork, "layer")?.node;
    expect(layer?.kind).toBe("element");

    if (layer?.kind === "element") {
      expect(SvgNavigation.getAttribute(layer, "transform")).toContain("matrix(");
    }
  });

  it("disables transforms for a locked semantic root", () => {
    I18nInitializer.setup("en");
    render(<InspectorPanel selectedIds={["layer"]} session={createInspectorSession({ locked: true })} />);

    expect(screen.getByText("Locked layers cannot be transformed.")).toBeInTheDocument();
    expect(screen.getByLabelText("Width")).toBeDisabled();
  });

  it("rejects a zero width instead of applying an epsilon-sized transform", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const width = screen.getByLabelText("Width");
    fireEvent.change(width, { target: { value: "0" } });
    fireEvent.blur(width);

    expect(session.engine.revision).toBe(1);
    expect(screen.getByText("Width and height must be greater than zero.")).toBeInTheDocument();
  });

  it("sets an absolute rotation from the single Rotation field", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const rotation = screen.getByLabelText("Rotation");
    expect(rotation).toHaveValue(0);

    fireEvent.change(rotation, { target: { value: "15" } });
    fireEvent.blur(rotation);

    expect(session.engine.revision).toBe(2);
    expect(rotation).toHaveValue(15);

    fireEvent.change(rotation, { target: { value: "15" } });
    fireEvent.blur(rotation);
    expect(session.engine.revision).toBe(2);

    fireEvent.change(rotation, { target: { value: "0" } });
    fireEvent.blur(rotation);
    expect(screen.getByLabelText("X")).toHaveValue(10);
    expect(screen.getByLabelText("Y")).toHaveValue(20);
  });

  it("edits common properties through transactions and supports undo/redo", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const name = screen.getByLabelText("Name");
    fireEvent.change(name, { target: { value: "Foreground" } });
    fireEvent.blur(name);
    fireEvent.click(screen.getByRole("button", { name: "Visibility" }));

    expect(session.engine.revision).toBe(3);
    expect(session.engine.manifest.layers.layer?.name).toBe("Foreground");
    expect(session.engine.artwork).toContain('display="none"');

    session.engine.undo();
    session.engine.undo();
    expect(session.engine.manifest.layers.layer?.name).toBe("Layer");
    expect(session.engine.artwork).not.toContain('display="none"');
    session.engine.redo();
    session.engine.redo();
    expect(session.engine.manifest.layers.layer?.name).toBe("Foreground");
    expect(session.engine.artwork).toContain('display="none"');
  });

  it("shows mixed multi-selection values and applies one atomic property change", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: MULTI_ARTWORK,
      layers: { first: { name: "First" }, second: { name: "Second" } },
    });

    render(<InspectorPanel selectedIds={["first", "second"]} session={session} />);

    const opacity = screen.getByLabelText("Opacity — mixed");
    expect(opacity).toHaveValue(null);
    expect(opacity).toHaveAttribute("placeholder", "Mixed");
    expect(opacity).toHaveAttribute("title", "Opacity — mixed");

    fireEvent.change(opacity, { target: { value: "0.6" } });
    fireEvent.blur(opacity);

    expect(session.engine.revision).toBe(2);
    const tree = session.engine.treeState().artwork;
    expect(SvgNavigation.getAttribute(SvgNavigation.findByManagedId(tree, "first")!.node, "opacity")).toBe("0.6");
    expect(SvgNavigation.getAttribute(SvgNavigation.findByManagedId(tree, "second")!.node, "opacity")).toBe("0.6");
    expect(session.engine.undoEntries()).toHaveLength(1);
  });

  it("normalizes group plus descendant selections and keeps group operations on the group", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="group"><rect data-nosvg-id="child" x="10" y="20" width="30" height="40" fill="#fff"/></g></svg>',
      layers: { group: { name: "Group" }, child: { name: "Child" } },
    });

    render(<InspectorPanel selectedIds={["group", "child"]} session={session} />);

    expect(screen.getByLabelText("Name")).toHaveValue("Group");
    const opacity = screen.getByLabelText("Opacity");
    fireEvent.change(opacity, { target: { value: "0.5" } });
    fireEvent.blur(opacity);

    const tree = session.engine.treeState().artwork;
    expect(SvgNavigation.getAttribute(SvgNavigation.findByManagedId(tree, "group")!.node, "opacity")).toBe("0.5");
    expect(SvgNavigation.getAttribute(SvgNavigation.findByManagedId(tree, "child")!.node, "opacity")).toBeUndefined();
  });

  it("coalesces opacity edits into one undo step and steps with the slider", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const field = screen.getByLabelText("Opacity");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "0.7" } });
    expect(session.engine.previewArtwork).toContain('opacity="0.7"');
    fireEvent.change(field, { target: { value: "0.5" } });
    expect(session.engine.revision).toBe(1);
    fireEvent.blur(field);

    expect(session.engine.revision).toBe(2);
    expect(session.engine.undoEntries()).toHaveLength(1);
    expect(session.engine.artwork).toContain('opacity="0.5"');

    fireEvent.keyDown(screen.getByLabelText("Opacity scrubber"), { key: "ArrowLeft" });
    expect(session.engine.artwork).toContain('opacity="0.49"');
  });

  it("persists frame settings without scaling artwork", () => {
    I18nInitializer.setup("en");
    const harness = createFrameHarness();

    render(
      <InspectorPanel
        activeFrame={harness.frame}
        activePack={harness.pack}
        projectFiles={harness.projectFiles}
        selectedIds={[]}
        session={null}
        onWorkspaceChanged={() => undefined}
      />,
    );

    const frameName = screen.getByLabelText("Frame name");
    fireEvent.change(frameName, { target: { value: "Hero" } });
    fireEvent.blur(frameName);

    const width = screen.getByLabelText("Width");
    fireEvent.change(width, { target: { value: "1000" } });
    fireEvent.blur(width);

    const resized = harness.frameState();
    expect(resized.name).toBe("Hero");
    expect(resized.id).toBe(harness.frame.id);
    expect(resized.rect.width).toBe(1000);
    expect(resized.content.manifest.canvas.width).toBe(1000);
    expect(resized.content.manifest.canvas.viewBox.width).toBe(1000);
    expect(resized.content.artwork).toContain('viewBox="0 0 1000 600"');
    expect(resized.content.artwork).toContain('data-nosvg-id="base"');
  });

  it("toggles the frame background between solid white and transparent", () => {
    I18nInitializer.setup("en");
    const harness = createFrameHarness();

    render(
      <InspectorPanel
        activeFrame={harness.frame}
        activePack={harness.pack}
        projectFiles={harness.projectFiles}
        selectedIds={[]}
        session={null}
        onWorkspaceChanged={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Transparent" }));
    expect(harness.frameState().background).toEqual({ mode: "transparent" });
    expect(harness.frameState().content.manifest.export?.background.transparent).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Solid" }));
    expect(harness.frameState().background).toEqual({ mode: "solid", color: "#ffffff" });

    harness.coordinator().undo();
    expect(harness.frameState().background).toEqual({ mode: "transparent" });
  });

  it("rejects invalid frame values with localized feedback and commits nothing", () => {
    I18nInitializer.setup("en");
    const harness = createFrameHarness();
    const revision = harness.coordinator().revision;

    render(
      <InspectorPanel
        activeFrame={harness.frame}
        activePack={harness.pack}
        projectFiles={harness.projectFiles}
        selectedIds={[]}
        session={null}
        onWorkspaceChanged={() => undefined}
      />,
    );

    const width = screen.getByLabelText("Width");
    fireEvent.change(width, { target: { value: "0" } });
    fireEvent.blur(width);
    expect(screen.getByRole("alert")).toHaveTextContent("The workspace action failed: invalid frame rect: frame size must be at least 8");
    expect(harness.coordinator().revision).toBe(revision);
  });

  it("keeps a focused edit when an unrelated AI transaction changes another root", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: MULTI_ARTWORK,
      layers: { first: { name: "First" }, second: { name: "Second" } },
    });

    render(<InspectorPanel selectedIds={["first"]} session={session} />);

    const x = screen.getByLabelText("X");
    fireEvent.focus(x);
    fireEvent.change(x, { target: { value: "25" } });

    session.engine.submit({
      source: "ai",
      baseRevision: session.engine.revision,
      operations: [
        { type: "set_property", targetId: "second", attribute: "opacity", value: "0.2" },
      ],
    });

    expect(x).toHaveValue(25);
  });

  it("announces mixed multi-selection in English accessible names", () => {
    I18nInitializer.setup("en");

    const session = createInspectorSession({
      artwork: MULTI_ARTWORK,
      layers: { first: { name: "First" }, second: { name: "Second" } },
    });

    render(<InspectorPanel selectedIds={["first", "second"]} session={session} />);

    expect(screen.getByLabelText("Opacity — mixed")).toBeInTheDocument();
  });

  it("associates selection validation errors with the failing field", () => {
    I18nInitializer.setup("en");
    const session = createInspectorSession();
    render(<InspectorPanel selectedIds={["layer"]} session={session} />);

    const x = screen.getByLabelText("X");
    fireEvent.change(x, { target: { value: "not-a-number" } });
    fireEvent.blur(x);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("id", "inspector-selection-error");
    expect(x).toHaveAttribute("aria-invalid", "true");
    expect(x).toHaveAttribute("aria-describedby", "inspector-selection-error");
    expect(session.engine.revision).toBe(1);
  });

  it("keeps frame renames isolated from other frames", () => {
    I18nInitializer.setup("en");
    const harness = createFrameHarness();
    const second = FrameCrudService.createFrame(harness.coordinator(), { packId: harness.pack.id, activeFrameId: harness.frame.id });

    if (second.frameId === null) {
      throw new Error("expected a second frame");
    }

    render(
      <InspectorPanel
        activeFrame={harness.frame}
        activePack={harness.pack}
        projectFiles={harness.projectFiles}
        selectedIds={[]}
        session={null}
        onWorkspaceChanged={() => undefined}
      />,
    );

    const frameName = screen.getByLabelText("Frame name");
    fireEvent.change(frameName, { target: { value: "Hero" } });
    fireEvent.blur(frameName);

    expect(harness.frameState().name).toBe("Hero");
    expect(harness.coordinator().state.frames.find((frame) => frame.id === second.frameId)?.name).not.toBe("Hero");
  });
});
