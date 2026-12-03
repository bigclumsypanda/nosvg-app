import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ChatToolFileList } from "@/Application/Chat/Messages/ChatToolFileList";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { ToolFilePreviews } from "@/Views/Containers/Chat/ToolFilePreviews";
import { ChatFilePicturesContext } from "@/Views/Models/Chat/Files/ChatFilePicturesContext";
import type { ChatFilePictures } from "@/Views/Models/Chat/Files/Interfaces/ChatFilePictures";
import { I18nInitializer } from "@/Views/Translations";

const FOX: WorkspaceFile = { id: "f0123456789ab", name: "fox.png", mediaType: "image/png", sizeBytes: 4, sha256: "a".repeat(64), addedAt: "2026-10-17T00:00:00.000Z" };

describe("ToolFilePreviews", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("shows a kept picture from the project's files and names a file removed since", () => {
    const requested: WorkspaceFile[] = [];
    const loaded = new Map([[FOX.sha256, { url: "blob:fox", missing: false }]]);

    const source: ChatFilePictures = {
      files: [FOX],
      pictures: {
        get: () => loaded,
        subscribe: () => () => undefined,
        request: (files) => requested.push(...files),
      },
    };

    render(
      <ChatFilePicturesContext.Provider value={source}>
        <ToolFilePreviews files={[{ id: FOX.id, name: FOX.name, mediaType: FOX.mediaType }, { id: "f9999999999999", name: "gone.png", mediaType: "image/png" }]} />
      </ChatFilePicturesContext.Provider>,
    );

    expect(screen.getAllByAltText("fox.png")[0]).toHaveAttribute("src", "blob:fox");
    expect(screen.getByText("gone.png (no longer in the project's files)")).toBeInTheDocument();
    expect(requested).toEqual([FOX]);
  });

  it("keeps every file of a large result and shows the rest on request", () => {
    const many = Array.from({ length: 33 }, (_, index) => ({ id: `f${String(index).padStart(12, "0")}`, name: `shot-${index}.png`, mediaType: "image/png" }));
    const files = ChatToolFileList.parse(many);

    render(<ToolFilePreviews files={files} />);

    expect(files).toHaveLength(33);
    expect(screen.getAllByRole("listitem")).toHaveLength(9);

    fireEvent.click(screen.getByRole("button", { name: "Show all 33 files" }));

    expect(screen.getAllByRole("listitem")).toHaveLength(33);
  });
});
