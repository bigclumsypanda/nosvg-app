// @vitest-environment jsdom
import { fireEvent, render, renderHook, screen, waitFor, waitForElementToBeRemoved } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { CompletionChimePlayer } from "@/Views/Lib/Audio/CompletionChimePlayer";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";
import { renderWithNotifications } from "@test/render-with-notifications";

function Trigger({ message, tone }: { readonly message: string; readonly tone?: "success" | "info" | "error" })
{
  const { notify } = useNotifications();

  return (
    <button type="button" onClick={() => notify(message, tone === undefined ? undefined : { tone })}>
      show
    </button>
  );
}

describe("NotificationsProvider", () => {
  it("shows a success toast with a close button that dismisses it", async () => {
    const { unmount } = renderWithNotifications(<Trigger message="Exported PNG to /tmp/poster.png" />);

    try {
      fireEvent.click(screen.getByRole("button", { name: "show" }));

      const toast = await screen.findByText("Exported PNG to /tmp/poster.png");
      expect(toast.closest("[data-type]")?.getAttribute("data-type")).toBe("success");

      const close = document.querySelector("[data-close-button]");

      if (close === null) {
        throw new Error("expected a close button on the toast");
      }

      fireEvent.click(close);
      await waitForElementToBeRemoved(() => screen.queryByText("Exported PNG to /tmp/poster.png"));
    } finally {
      unmount();
    }
  });

  it("renders error toasts with the error variant", async () => {
    const { unmount } = renderWithNotifications(<Trigger message="Export failed" tone="error" />);

    try {
      fireEvent.click(screen.getByRole("button", { name: "show" }));

      const toast = await screen.findByText("Export failed");
      expect(toast.closest("[data-type]")?.getAttribute("data-type")).toBe("error");
    } finally {
      unmount();
    }
  });

  it("throws outside the provider like every other shell provider", () => {
    expect(() => renderHook(() => useNotifications())).toThrow("useNotifications must be used inside NotificationsProvider");

    expect(() =>
      renderHook(() => useNotifications(), {
        wrapper: ({ children }) => (
          <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
            <NotificationsProvider>{children}</NotificationsProvider>
          </ThemeContext.Provider>
        ),
      })
    ).not.toThrow();
  });

  it("mounts the toaster inside the application theme", async () => {
    const { unmount } = render(
      <ThemeContext.Provider value={{ mode: "dark", resolvedTheme: "dark", setTheme: () => undefined }}>
        <NotificationsProvider>
          <Trigger message="Theme check" />
        </NotificationsProvider>
      </ThemeContext.Provider>,
    );

    try {
      fireEvent.click(screen.getByRole("button", { name: "show" }));
      await screen.findByText("Theme check");

      const toaster = document.querySelector("[data-sonner-toaster]");

      if (toaster === null) {
        throw new Error("expected the sonner toaster region");
      }

      expect(toaster.getAttribute("data-sonner-theme")).toBe("dark");
    } finally {
      unmount();
    }
  });

  it("chimes a completion toast only while notification sound is on", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    const play = vi.spyOn(CompletionChimePlayer.prototype, "play").mockImplementation(() => undefined);

    function CompletionTrigger()
    {
      const { notify } = useNotifications();

      return (
        <button type="button" onClick={() => notify("Exported SVG to /tmp/chime.svg", { completion: true })}>
          export
        </button>
      );
    }

    const { unmount } = render(
      <PreferencesProvider preferences={preferences}>
        <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined }}>
          <NotificationsProvider>
            <CompletionTrigger />
          </NotificationsProvider>
        </ThemeContext.Provider>
      </PreferencesProvider>,
    );

    try {
      fireEvent.click(screen.getByRole("button", { name: "export" }));
      await screen.findAllByText("Exported SVG to /tmp/chime.svg");
      expect(play).not.toHaveBeenCalled();

      await preferences.setAgentNotifications({ enabled: true, sound: true, system: false });
      fireEvent.click(screen.getByRole("button", { name: "export" }));

      await waitFor(() => {
        expect(play).toHaveBeenCalledWith("finished");
      });
    } finally {
      play.mockRestore();
      unmount();
    }
  });
});
