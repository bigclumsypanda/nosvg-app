// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useEditorSessionTransition } from "@/Views/Hooks/App/useEditorSessionTransition";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";
import { I18nInitializer } from "@/Views/Translations";

describe("useEditorSessionTransition", () => {
  it("opens a staged saved recovery without rereading stale canonical content", async () => {
    const i18n = I18nInitializer.setup("en");
    const saved = ProjectFileFactory.create({ name: "Saved" });
    const recovered = { ...saved, name: "Recovered", updatedAt: "2026-09-17T12:00:00.000Z" };
    const path = "/projects/site.nosvg";
    const bridge = new MockNativeBridge({ files: { [path]: "project-container" } });
    bridge.projectFiles[path] = saved;
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const staged = service.projectFiles.restoreRecovery(recovered, path, 1);
    const generationStopRef = { current: null };

    const { result, unmount } = renderHook(() => useEditorSessionTransition(service, i18n.t, generationStopRef), {
      wrapper: ({ children }) => (
        <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
          <NotificationsProvider>{children}</NotificationsProvider>
        </ThemeContext.Provider>
      ),
    });

    act(() => result.current.showProjectFileOpened({ project: staged, path }));

    await waitFor(() => expect(result.current.editorSession).not.toBeNull());
    expect(service.projectFiles.current()?.name).toBe("Recovered");
    expect(result.current.editorSession?.metadata.project?.name).toBe("Recovered");

    unmount();
    service.dispose();
    await persistence.close();
  });

  it("records project identity when a session is opened outside Home", async () => {
    const i18n = I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const project = service.projectFiles.createProject("Imported");
    const frameId = project.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected a default frame");
    }

    const session = await service.workflows.openProjectFileForFrame(project, frameId, null);
    const generationStopRef = { current: null };

    const { result, unmount } = renderHook(() => useEditorSessionTransition(service, i18n.t, generationStopRef), {
      wrapper: ({ children }) => (
        <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
          <NotificationsProvider>{children}</NotificationsProvider>
        </ThemeContext.Provider>
      ),
    });

    await act(() => result.current.showEditor(session));

    expect(result.current.activeProjectFile).toMatchObject({ project: { id: project.id }, path: null });

    unmount();
    service.dispose();
    await persistence.close();
  });
});
