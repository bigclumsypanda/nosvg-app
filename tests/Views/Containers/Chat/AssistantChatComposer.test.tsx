// @vitest-environment jsdom
import { AssistantRuntimeProvider, type AttachmentAdapter, type ChatModelAdapter, useAui, useLocalRuntime } from "@assistant-ui/react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { AssistantChatComposer } from "@/Views/Containers/Chat/AssistantChatComposer";
import { I18nInitializer } from "@/Views/Translations";

const CHAT_MODEL: ChatModelAdapter = {
  async *run()
  {
    await Promise.resolve();
    yield { content: [], status: { type: "complete", reason: "stop" } };
  },
};

function adapter(withContent: boolean): AttachmentAdapter
{
  return {
    accept: "image/*",
    add: (state) =>
      Promise.resolve({
        id: "att-1",
        type: "image",
        name: state.file.name,
        file: state.file,
        status: { type: "requires-action", reason: "composer-send" },
        ...(withContent ? { content: [{ type: "image" as const, image: "data:image/png;base64,iVBORw0KGgo=", filename: state.file.name }] } : {}),
      }),
    send: (attachment) => Promise.resolve({ ...attachment, status: { type: "complete" }, content: attachment.content ?? [] }),
    remove: () => Promise.resolve(),
  };
}

function AddAttachmentOnMount()
{
  const aui = useAui();

  useEffect(() => {
    void aui.composer.addAttachment(new File([new Uint8Array([1])], "screenshot.png", { type: "image/png" }));
  }, [aui]);

  return null;
}

function SetComposerText({ text }: { readonly text: string })
{
  const aui = useAui();

  return <button type="button" data-testid="set-composer-text" onClick={() => aui.composer.setText(text)}>Set text</button>;
}

function renderComposer(attachments: AttachmentAdapter, modelOptions: readonly ModelOption[] = [], mentions?: {
  readonly items: readonly { readonly id: string; readonly type: string; readonly label: string; readonly description?: string }[];
  readonly text: string;
}, pickChatAttachments?: () => Promise<readonly File[] | null>)
{
  function Harness()
  {
    const runtime = useLocalRuntime(CHAT_MODEL, { adapters: { attachments } });

    return (
      <AssistantRuntimeProvider runtime={runtime}>
        {pickChatAttachments === undefined ? <AddAttachmentOnMount /> : null}
        {mentions === undefined ? null : <SetComposerText text={mentions.text} />}
        <AssistantChatComposer
          loadChatSelection={() => Promise.resolve(null)}
          saveChatSelection={() => undefined}
          saveChatReasoningEffort={() => undefined}
          models={[]}
          modelOptions={modelOptions}
          imagesEnabled
          imageBlockedNo={false}
          readClipboardImage={() => Promise.resolve(null)}
          {...(pickChatAttachments === undefined ? {} : { pickChatAttachments })}
          {...(mentions === undefined ? {} : { mentionItems: mentions.items })}
        />
      </AssistantRuntimeProvider>
    );
  }

  return render(<Harness />);
}

describe("AssistantChatComposer attachment preview", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("renders the bounded thumbnail from the attachment content", async () => {
    const { container } = renderComposer(adapter(true));

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).not.toBeNull());
    expect(container.querySelector('[data-testid^="attachment-preview-"]')?.getAttribute("src")).toBe("data:image/png;base64,iVBORw0KGgo=");
  });

  it("drops the attachment once its chip is deleted from the message", async () => {
    const { container } = renderComposer(adapter(true), [], { items: [], text: "no picture after all" });

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).not.toBeNull());
    await screen.findByText("Image #1");
    fireEvent.click(screen.getByTestId("set-composer-text"));

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).toBeNull());
  });

  it("falls back to the extension label when the attachment has no image content", async () => {
    const { container } = renderComposer(adapter(false));

    await waitFor(() => expect(container.textContent).toContain("screenshot.png"));
    expect(container.querySelector('[data-testid^="attachment-preview-"]')).toBeNull();
  });

  it("uses the native picker from the existing attachment button", async () => {
    let picks = 0;

    renderComposer(adapter(true), [], undefined, () => {
      picks += 1;

      return Promise.resolve([new File([new Uint8Array([1])], "picked.png", { type: "image/png" })]);
    });

    fireEvent.click(screen.getByRole("button", { name: "Attach image, SVG or document (PDF, TXT, MD, CSV, JSON)" }));

    await waitFor(() => expect(screen.getByText("picked.png")).toBeInTheDocument());
    expect(picks).toBe(1);
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it("always shows the context-window meter", async () => {
    const { container } = renderComposer(adapter(false));

    await waitFor(() => expect(container.querySelector('[aria-label="Context usage"]')).not.toBeNull());
    expect(container.querySelector('[aria-label="Context usage"]')).toHaveTextContent("0 (0%)");
  });
});

describe("AssistantChatComposer reasoning select", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  const MODEL_ONE: ModelOption = {
    id: "p1:model-1",
    name: "Model One",
    efforts: [
      { id: "none", name: "Off" },
      { id: "low", name: "Low" },
      { id: "high", name: "High" },
    ],
  };

  it("renders the model's reasoning level in a separate select, not inside the model trigger", () => {
    const { getByTestId } = renderComposer(adapter(false), [MODEL_ONE]);

    const trigger = getByTestId("chat-reasoning-select");

    expect(trigger).toHaveAttribute("aria-label", "Reasoning effort");
    expect(trigger).toHaveTextContent("Off");
    expect(getByTestId("chat-model-picker")).toHaveTextContent("Model One");
    expect(getByTestId("chat-model-picker")).not.toHaveTextContent("High");
  });

  it("hides the reasoning select for a model without configurable reasoning", () => {
    const plain: ModelOption = { id: "p1:plain", name: "Plain" };
    const { queryByTestId } = renderComposer(adapter(false), [plain]);

    expect(queryByTestId("chat-reasoning-select")).toBeNull();
  });

  it("defaults to medium when the model supports it", () => {
    const model: ModelOption = {
      id: "p1:model-1",
      name: "Model One",
      efforts: [
        { id: "none", name: "Off" },
        { id: "low", name: "Low" },
        { id: "medium", name: "Medium" },
        { id: "high", name: "High" },
      ],
    };

    const { getByTestId } = renderComposer(adapter(false), [model]);

    expect(getByTestId("chat-reasoning-select")).toHaveTextContent("Medium");
  });
});

describe("AssistantChatComposer mentions", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  const ITEMS = [
    { id: "frame-a", type: "frame", label: "Hero", description: "800x600" },
    { id: "frame-a::door", type: "layer", label: "Hero / Body / Door", description: "Door" },
    { id: "ref-1", type: "reference", label: "Bike style", description: "Chrome and leather" },
  ];

  it("renders canonical directives as atomic entity chips in the composer", async () => {
    renderComposer(adapter(false), [], { items: ITEMS, text: ":layer[Hero / Body / Door]{name=frame-a::door}" });
    fireEvent.click(screen.getByTestId("set-composer-text"));

    const chip = await screen.findByTestId("chat-mention-chip");

    expect(chip).toHaveTextContent("Hero / Body / Door");
    expect(chip).toHaveAttribute("data-mention-type", "layer");
    expect(screen.getByTestId("chat-composer")).not.toHaveTextContent("frame-a::door");
  });

  it("slides the entity picker out from behind the composer at full width", async () => {
    renderComposer(adapter(false), [], { items: ITEMS, text: "@" });
    fireEvent.click(screen.getByTestId("set-composer-text"));

    const picker = await screen.findByRole("listbox", { name: "Mention a project entity" });

    expect(picker).toHaveClass("absolute", "inset-x-2", "bottom-full", "z-0");
    expect(screen.getByTestId("chat-composer-form")).toHaveClass("relative", "z-10");
    expect(picker).toHaveTextContent("Hero");
    expect(picker).toHaveTextContent("Door");
    expect(picker).toHaveTextContent("Bike style");
  });

  it("shows only the first three matches", async () => {
    const items = Array.from({ length: 30 }, (_, index) => ({
      id: `layer-${index}`,
      type: "layer",
      label: `Hero / Layer ${index}`,
      description: `Layer ${index}`,
    }));

    renderComposer(adapter(false), [], { items, text: "@" });
    fireEvent.click(screen.getByTestId("set-composer-text"));

    const picker = await screen.findByRole("listbox", { name: "Mention a project entity" });

    await waitFor(() => expect(within(picker).getAllByRole("option")).toHaveLength(3));
    expect(picker).toHaveTextContent("Layer 0");
    expect(picker).toHaveTextContent("Layer 2");
    expect(picker).not.toHaveTextContent("Layer 3");
  });
});
