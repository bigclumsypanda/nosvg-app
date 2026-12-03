// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { HomeProjectsPanel } from "@/Views/Containers/Home/HomeProjectsPanel";
import { I18nInitializer } from "@/Views/Translations";

import { renderWithNotifications } from "@test/render-with-notifications";

describe("Home projects view", () => {
  it("renders the first project frame as a fitted PNG preview", async () => {
    I18nInitializer.setup("en");
    const createObjectURL = vi.fn(() => "blob:project-preview");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const bridge = new MockNativeBridge({ files: { "/home/preview.nosvg": "project-container" } });
    const project = ProjectFileFactory.create({ name: "Preview" });
    bridge.projectFiles["/home/preview.nosvg"] = project;
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: project.id,
      filePath: "/home/preview.nosvg",
      fileName: "preview.nosvg",
      title: project.name,
      updatedAt: project.updatedAt,
    });

    await persistence.recents.recordEdit(project.id, project.updatedAt);
    const service = HomeServiceFactory.create(bridge, persistence);

    const { unmount } = renderWithNotifications(<HomeProjectsPanel service={service} />);

    const preview = await screen.findByTestId("home-project-preview");
    expect(preview).toHaveAttribute("src", "blob:project-preview");
    expect(preview).toHaveClass("object-contain");
    expect(createObjectURL).toHaveBeenCalled();
    expect(bridge.calls).toContain("renderPng");

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:project-preview");
    service.dispose();
    await persistence.close();
  });

  it("focuses search with the global shortcut and keeps document actions keyboard reachable", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: { "/home/icon.nosvg": "indexed document" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "home-doc",
      filePath: "/home/icon.nosvg",
      fileName: "icon.nosvg",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("home-doc", "2026-09-05T12:00:00.000Z");

    const service = HomeServiceFactory.create(bridge, persistence);
    renderWithNotifications(<HomeProjectsPanel service={service} />);

    const card = await screen.findByTestId("home-document-card");
    expect(card).not.toHaveAttribute("role", "button");
    expect(card).not.toHaveAttribute("tabindex");
    expect(within(card).getByRole("button", { name: /open.*icon\.nosvg/i })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Show in folder" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Remove" })).toBeInTheDocument();
    const edited = within(card).getByTestId("home-card-edited");
    expect(edited).toHaveTextContent(/Edited|Not edited yet/);
    expect(edited).toHaveClass("h-7");
    expect(edited).not.toHaveClass("opacity-0");

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(screen.getByRole("searchbox"));

    await I18nInitializer.apply("en");
    await waitFor(() => expect(screen.getByText("Welcome back")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Show in folder" }));
    await waitFor(() => expect(bridge.calls).toContain("revealInFolder"));
    service.dispose();
  });

  it("confirms removal from recents and explains that the project file is preserved", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: { "/home/icon.nosvg": "indexed document" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "home-doc",
      filePath: "/home/icon.nosvg",
      fileName: "icon.nosvg",
      title: "Icon set",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("home-doc", "2026-09-05T12:00:00.000Z");
    const service = HomeServiceFactory.create(bridge, persistence);
    renderWithNotifications(<HomeProjectsPanel service={service} />);

    const card = await screen.findByTestId("home-document-card");
    fireEvent.click(within(card).getByRole("button", { name: "Remove" }));

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Remove from recent projects?")).toBeInTheDocument();
    expect(within(dialog).getByText(/file will remain on your device/i)).toBeInTheDocument();
    expect(card).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Remove project" }));
    await waitFor(() => expect(screen.queryByTestId("home-document-card")).not.toBeInTheDocument());
    expect(await screen.findByText("icon.nosvg was removed from recents.")).toBeInTheDocument();

    service.dispose();
    await persistence.close();
  });

  it("opens new project dialog and open-project picker with Ctrl shortcuts", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const onProjectFileOpened = vi.fn();

    renderWithNotifications(
      <HomeProjectsPanel
        service={service}
        onProjectFileOpened={onProjectFileOpened}
      />,
    );

    fireEvent.keyDown(window, { key: "n", ctrlKey: true });
    expect(await screen.findByTestId("new-project-form")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    bridge.nextProjectPick = { path: "/home/site.nosvg" };
    bridge.projectFiles["/home/site.nosvg"] = ProjectFileFactory.create({ name: "Site" });
    fireEvent.keyDown(window, { key: "o", ctrlKey: true });
    await waitFor(() => expect(onProjectFileOpened).toHaveBeenCalledTimes(1));
    service.dispose();
  });

  it("does not trigger project shortcuts while typing in the search field", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const onProjectFileOpened = vi.fn();

    renderWithNotifications(
      <HomeProjectsPanel
        service={service}
        onProjectFileOpened={onProjectFileOpened}
      />,
    );

    const search = await screen.findByRole("searchbox");
    fireEvent.keyDown(search, { key: "n", ctrlKey: true });
    fireEvent.keyDown(search, { key: "o", ctrlKey: true });
    expect(onProjectFileOpened).not.toHaveBeenCalled();
    service.dispose();
  });

  it("shows the projects section with an empty state when no recents exist", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    renderWithNotifications(<HomeProjectsPanel service={service} />);

    await waitFor(() => expect(service.index.snapshot.loading).toBe(false));
    expect(screen.getByRole("heading", { name: "Projects" })).toBeInTheDocument();
    expect(screen.queryByTestId("home-document-card")).not.toBeInTheDocument();
    service.dispose();
  });

  it("keeps search feedback visible when an explicit search has no matches", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    renderWithNotifications(<HomeProjectsPanel service={service} />);

    const search = await screen.findByRole("searchbox");
    fireEvent.change(search, { target: { value: "missing" } });

    expect(await screen.findByRole("heading", { name: "Search results" })).toBeInTheDocument();
    expect(await screen.findByText("No matching documents")).toBeInTheDocument();
    service.dispose();
  });

  it("shows unavailable recents separately from accessible recents", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: { "/projects/moved/missing.nosvg": "project-container" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "missing-doc",
      filePath: "/projects/moved/missing.nosvg",
      fileName: "missing.nosvg",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("missing-doc", "2026-09-05T12:00:00.000Z");
    const service = HomeServiceFactory.create(bridge, persistence);

    renderWithNotifications(<HomeProjectsPanel service={service} />);
    await screen.findByTestId("home-document-card");

    await persistence.documents.markMissing("missing-doc", "2026-09-06T00:00:00.000Z");

    expect(await screen.findByRole("heading", { name: "Unavailable recents" })).toBeInTheDocument();
    expect(screen.getByText("missing.nosvg")).toBeInTheDocument();
    service.dispose();
  });

  it("hides a recent whose file is gone from every list on refresh", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "gone-doc",
      filePath: "/home/gone.nosvg",
      fileName: "gone.nosvg",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("gone-doc", "2026-09-05T12:00:00.000Z");
    const service = HomeServiceFactory.create(bridge, persistence);

    renderWithNotifications(<HomeProjectsPanel service={service} />);

    await waitFor(() => expect(screen.queryByTestId("home-document-card")).not.toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "Unavailable recents" })).not.toBeInTheDocument();
    service.dispose();
  });

  it("groups all primary actions and opens project creation in a dialog", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    renderWithNotifications(<HomeProjectsPanel service={service} />);

    const actions = await screen.findByTestId("home-action-group");
    expect(actions).toContainElement(screen.getByRole("button", { name: "New project" }));
    expect(actions).toContainElement(screen.getByRole("button", { name: "Open project" }));
    expect(screen.queryByTestId("new-project-form")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New project" }));
    expect(await screen.findByRole("dialog", { name: "New project" })).toBeInTheDocument();
    expect(screen.getByTestId("new-project-form")).toBeInTheDocument();
    expect(screen.getByTestId("new-project-name")).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByTestId("new-project-form")).not.toBeInTheDocument());
    service.dispose();
  });

  it("creates an unsaved project from the dialog and opens it", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const onProjectFileOpened = vi.fn();
    renderWithNotifications(<HomeProjectsPanel service={service} onProjectFileOpened={onProjectFileOpened} />);

    fireEvent.click(await screen.findByRole("button", { name: "New project" }));
    fireEvent.change(screen.getByTestId("new-project-name"), { target: { value: "Site" } });
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => expect(onProjectFileOpened).toHaveBeenCalledTimes(1));
    expect(onProjectFileOpened.mock.calls[0]?.[0]).toMatchObject({ path: null });
    service.dispose();
  });

  it("opens a recent project file from its card", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: { "/home/site.nosvg": "project-container" } });
    bridge.projectFiles["/home/site.nosvg"] = ProjectFileFactory.create({ name: "Site" });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "site",
      filePath: "/home/site.nosvg",
      fileName: "site.nosvg",
      title: "Site",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("site", "2026-09-05T12:00:00.000Z");
    const service = HomeServiceFactory.create(bridge, persistence);
    const onProjectFileOpened = vi.fn();
    renderWithNotifications(<HomeProjectsPanel service={service} onProjectFileOpened={onProjectFileOpened} />);

    const card = await screen.findByTestId("home-document-card");
    fireEvent.click(within(card).getByRole("button", { name: /open.*site/i }));

    await waitFor(() => expect(onProjectFileOpened).toHaveBeenCalledTimes(1));
    service.dispose();
  });

  it("keeps the work recovery still holds as library projects, without asking and without touching saved files", async () => {
    I18nInitializer.setup("en");
    const saved = ProjectFileFactory.create({ name: "Saved" });
    const unsaved = ProjectFileFactory.create({ name: "Crashed" });
    const path = "/home/site.nosvg";
    const bridge = new MockNativeBridge({ files: { [path]: "project-container" } });
    bridge.projectFiles[path] = saved;
    await bridge.writeProjectRecovery({ project: unsaved, revision: 3, persistedRevision: 0, canonicalPath: null });
    await bridge.writeProjectRecovery({ project: { ...saved, name: "Recovered" }, revision: 3, persistedRevision: 1, canonicalPath: path });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    renderWithNotifications(<HomeProjectsPanel service={service} />);

    await waitFor(() => expect(screen.getAllByTestId("home-document-card")).toHaveLength(2));
    expect(bridge.projectFiles["/mock/Documents/NoSVG/Crashed.nosvg"]?.id).toBe(unsaved.id);
    expect(bridge.projectFiles["/mock/Documents/NoSVG/Recovered.nosvg"]?.id).not.toBe(saved.id);
    expect(bridge.projectFiles[path]?.name).toBe("Saved");
    expect((await bridge.listProjectRecovery()).records).toHaveLength(0);
    expect(screen.queryByText("Recovered project")).not.toBeInTheDocument();

    service.dispose();
    await persistence.close();
  });

  it("anchors the copyright footer with a working License action", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    renderWithNotifications(<HomeProjectsPanel service={service} />);

    expect(screen.getByTestId("home-footer")).toHaveTextContent("© 2026 Andrii Plaksin · License");

    fireEvent.click(within(screen.getByTestId("home-footer")).getByRole("button", { name: "License" }));

    const viewer = await screen.findByTestId("legal-document-dialog");
    await waitFor(() => expect(viewer).toHaveTextContent("MIT License"));
    service.dispose();
  });
});
