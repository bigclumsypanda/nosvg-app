// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { ProjectSwitcher } from "@/Views/Containers/Editor/ProjectSwitcher";
import { I18nInitializer } from "@/Views/Translations";

function recent(id: string, filePath: string, title: string): HomeDocument
{
  return { id, filePath, fileName: `${title}.nosvg`, title, lastEditedAt: null, lastOpenedAt: "2026-01-01T00:00:00.000Z", isMissing: false, thumbnail: null };
}

function fakeService(input: {
  readonly recents?: readonly HomeDocument[];
  readonly name?: string;
  readonly path?: string | null;
  readonly overrides?: Partial<HomeService>;
} = {}): HomeService
{
  return {
    index: {
      snapshot: { loading: false, indexAvailable: true, detail: null, recents: input.recents ?? [], unavailableRecents: [] },
      subscribe: () => () => undefined,
    },
    projectFiles: {
      current: () => input.name === undefined ? null : { name: input.name },
      canonicalPath: () => input.path ?? null,
    },
    openProjectFile: vi.fn(),
    pickAndOpenProjectFile: vi.fn(),
    createProjectFile: vi.fn(),
    ...input.overrides,
  } as unknown as HomeService;
}

function open(): void
{
  fireEvent.keyDown(screen.getByRole("button", { name: /switch project/i }), { key: "Enter" });
}

describe("ProjectSwitcher", () => {
  it("lists the open project and the recents, without repeating the open one", () => {
    I18nInitializer.setup("en");

    const service = fakeService({
      recents: [recent("a", "/home/u/Work/Logo.nosvg", "Logo"), recent("b", "/home/u/Docs/Game.nosvg", "Game")],
      name: "Logo",
      path: "/home/u/Work/Logo.nosvg",
    });

    render(
      <ProjectSwitcher
        service={service}
        onOpenProjectSettings={() => undefined}
        onCloseProject={() => undefined}
        onProjectFileOpened={() => undefined}
      />,
    );

    open();

    const menu = screen.getByRole("menu", { hidden: true });

    expect(within(menu).getAllByText("Logo")).toHaveLength(1);
    expect(within(menu).getByText("/home/u/Work")).toBeInTheDocument();
    expect(within(menu).getByText("Game")).toBeInTheDocument();
    expect(within(menu).getByText("/home/u/Docs")).toBeInTheDocument();
  });

  it("opens a recent project through the same flow Home uses", async () => {
    I18nInitializer.setup("en");
    const outcome = { project: { name: "Game" }, path: "/home/u/Docs/Game.nosvg" };
    const openProjectFile = vi.fn().mockResolvedValue(outcome);
    const onProjectFileOpened = vi.fn();

    const service = fakeService({
      recents: [recent("b", "/home/u/Docs/Game.nosvg", "Game")],
      name: "Logo",
      path: "/home/u/Work/Logo.nosvg",
      overrides: { openProjectFile },
    });

    render(
      <ProjectSwitcher
        service={service}
        onOpenProjectSettings={() => undefined}
        onCloseProject={() => undefined}
        onProjectFileOpened={onProjectFileOpened}
      />,
    );

    open();
    fireEvent.click(screen.getByText("Game"));
    await vi.waitFor(() => expect(onProjectFileOpened).toHaveBeenCalledWith(outcome));

    expect(openProjectFile).toHaveBeenCalledWith("/home/u/Docs/Game.nosvg");
  });

  it("reports nothing when the picker is cancelled", async () => {
    I18nInitializer.setup("en");
    const onProjectFileOpened = vi.fn();
    const pickAndOpenProjectFile = vi.fn().mockResolvedValue(null);

    render(
      <ProjectSwitcher
        service={fakeService({ name: "Logo", overrides: { pickAndOpenProjectFile } })}
        onOpenProjectSettings={() => undefined}
        onCloseProject={() => undefined}
        onProjectFileOpened={onProjectFileOpened}
      />,
    );

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: /open project/i, hidden: true }));
    await vi.waitFor(() => expect(pickAndOpenProjectFile).toHaveBeenCalled());

    expect(onProjectFileOpened).not.toHaveBeenCalled();
  });

  it("says so when the open project has no file yet", () => {
    I18nInitializer.setup("en");

    render(
      <ProjectSwitcher
        service={fakeService({ name: "Untitled project" })}
        onOpenProjectSettings={() => undefined}
        onCloseProject={() => undefined}
        onProjectFileOpened={() => undefined}
      />,
    );

    open();

    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
  });
});
