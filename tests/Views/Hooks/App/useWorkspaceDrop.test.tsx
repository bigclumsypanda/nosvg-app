// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { useWorkspaceDrop } from "@/Views/Hooks/App/useWorkspaceDrop";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";
import { I18nInitializer } from "@/Views/Translations";

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
    <NotificationsProvider>{children}</NotificationsProvider>
  </ThemeContext.Provider>
);

function target(attribute: string, value: string): Element
{
  const element = document.createElement("div");

  element.setAttribute(attribute, value);
  document.body.append(element);

  return element;
}

describe("useWorkspaceDrop", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("puts files dropped on the Files tab into the library and files dropped on the chat into the composer", async () => {
    I18nInitializer.setup("en");

    const addProjectFiles = vi.fn(() => Promise.resolve());
    const addChatFiles = vi.fn(() => Promise.resolve());
    const importDropped = vi.fn(() => Promise.resolve(false));
    const files = target("data-file-drop", "files");
    const chat = target("data-testid", "pack-chat-panel");

    const { result } = renderHook(() =>
      useWorkspaceDrop({
        activeSection: "editor",
        addChatFiles,
        addProjectFiles,
        canvasHandleRef: { current: null },
        importDropped,
        homeService: {} as HomeService,
        activeProjectFile: null,
        editorSession: null,
        showImportSummary: () => undefined,
        showEditor: () => Promise.resolve(true),
        showProjectFileStateless: () => undefined,
        t: ((key: string) => key) as never,
      }), { wrapper });

    const inputs = [{ name: "brief.md", path: "/home/me/brief.md" }];

    document.elementFromPoint = () => files;
    await result.current(inputs, { x: 1, y: 1 });
    document.elementFromPoint = () => chat;
    await result.current(inputs, { x: 2, y: 2 });

    expect(addProjectFiles).toHaveBeenCalledWith(["/home/me/brief.md"]);
    expect(addChatFiles).toHaveBeenCalledWith(inputs);
    expect(importDropped).not.toHaveBeenCalled();
  });
});
