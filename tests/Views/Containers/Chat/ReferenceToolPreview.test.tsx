// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { ToolActivityCard } from "@/Views/Containers/Chat/ToolActivityCard";
import { ChatReferenceImageContext } from "@/Views/Models/Chat/References/ChatReferenceImageContext";
import { I18nInitializer } from "@/Views/Translations";

import { pngImage } from "@test/Fakes/ReferenceImageFixtures";

const ACTIVITY: ChatToolActivity = {
  toolCallId: "call-1",
  toolName: "get_reference",
  kind: "read",
  status: "succeeded",
  summary: "Loaded reference 'Cat style'",
  detail: null,
  revision: null,
  operationId: null,
  durationMs: 12,
  affectedIds: [],
  referencePreview: { referenceId: "ref-1", name: "Cat style" },
};

function renderCard(resolve: ((id: string) => ReturnType<typeof pngImage> | null) | null)
{
  return render(
    <ChatReferenceImageContext.Provider value={resolve}>
      <ToolActivityCard activity={ACTIVITY} />
    </ChatReferenceImageContext.Provider>,
  );
}

describe("reference tool preview", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("shows the reference thumbnail from the project library", () => {
    renderCard((id) => (id === "ref-1" ? pngImage() : null));

    const preview = screen.getByTestId("tool-reference-preview");

    expect(preview).toHaveTextContent("Cat style");
    expect(preview).toHaveTextContent("32×24");
    expect(within(preview).getAllByRole("img")[0]?.getAttribute("src")).toMatch(/^data:image\/png;base64,/u);
  });

  it("falls back to the name when the reference was deleted", () => {
    renderCard(() => null);

    expect(screen.getByTestId("tool-reference-preview")).toHaveTextContent("no longer in the project");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows nothing extra outside a project", () => {
    renderCard(null);

    expect(screen.getByTestId("tool-reference-preview")).toHaveTextContent("no longer in the project");
  });
});
