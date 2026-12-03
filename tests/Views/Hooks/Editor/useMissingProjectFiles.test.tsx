import { act, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { WorkspaceFileEdits } from "@/Domain/Project/Models/WorkspaceFileEdits";
import { useMissingProjectFiles } from "@/Views/Hooks/Editor/useMissingProjectFiles";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";
import { I18nInitializer } from "@/Views/Translations";

import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

const LOGO = { name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64) };

describe("useMissingProjectFiles", () => {
  it("says at once which files a save left out and clears once a save finds them", async () => {
    await I18nInitializer.apply("en");

    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);

    service.createProject("Site");
    await service.saveProjectAs({});

    const coordinator = service.coordinator();
    const project = service.current();

    if (coordinator === null || project === null) {
      throw new Error("expected an open project");
    }

    coordinator.commitMetadata(WorkspaceFileEdits.add(project, [LOGO], "2026-10-16T00:00:00.000Z").project, "Add 1 file(s)", "files");

    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
        <NotificationsProvider>{children}</NotificationsProvider>
      </ThemeContext.Provider>
    );

    const { result } = renderHook(() => useMissingProjectFiles(service), { wrapper });

    port.nextMissingFiles = ["faaaaaaaaaaaa"];
    await act(() => service.saveProject());

    expect(result.current).toEqual(["Logo.svg"]);
    expect(await screen.findByText(/saved without Logo\.svg/u)).toBeInTheDocument();

    await act(() => service.saveProject());

    expect(result.current).toEqual([]);
  });
});
