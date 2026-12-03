// @vitest-environment jsdom
import { AssistantRuntimeProvider, type ChatModelAdapter, useAui, useLocalRuntime } from "@assistant-ui/react";
import { render, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { describe, expect, it } from "vitest";

import { ChatAttachmentSourceStore } from "@/Application/Chat/Persistence/ChatAttachmentSourceStore";
import { ChatAttachmentRefusedError } from "@/Views/Models/Chat/AssistantUi/Runtime/ChatAttachmentRefusedError";
import { DocumentChatAttachmentAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatAttachmentAdapter";
import { DocumentChatThreadInput } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatThreadInput";

describe("DocumentChatAttachmentAdapter", () => {
  it("delivers an attached text document to the model input without a binary file payload", async () => {
    let modelPrompt = "";
    let sentMessage = "";

    const model: ChatModelAdapter = {
      async *run({ messages })
      {
        const user = messages.at(-1);

        if (user !== undefined) {
          modelPrompt = DocumentChatThreadInput.userText(user);
          sentMessage = JSON.stringify(user);
        }

        await Promise.resolve();

        yield { content: [], status: { type: "complete", reason: "stop" } };
      },
    };

    function SendDocument()
    {
      const aui = useAui();
      const started = useRef(false);

      useEffect(() => {
        if (started.current) {
          return;
        }

        started.current = true;
        const file = new File(["Use a blue hull."], "brief.txt", { type: "text/plain" });
        Object.defineProperty(file, "arrayBuffer", { value: () => Promise.resolve(new TextEncoder().encode("Use a blue hull.").buffer) });
        void aui.composer.addAttachment(file).then(() => aui.composer.send());
      }, [aui]);

      return null;
    }

    function Harness()
    {
      const runtime = useLocalRuntime(model, { adapters: { attachments: new DocumentChatAttachmentAdapter(new ChatAttachmentSourceStore(null)) } });

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <SendDocument />
        </AssistantRuntimeProvider>
      );
    }

    render(<Harness />);

    await waitFor(() => expect(modelPrompt, sentMessage).toContain("[Attached document: brief.txt]\nUse a blue hull."));
  });

  it("puts the attachments of a sent message into the project's files together, even when their reads finish apart", async () => {
    const batches: string[][] = [];

    const project = sendInProject((uploads) => {
      batches.push(uploads.map((upload) => upload.name));

      return uploads.map((upload, index) => ({
        id: `f${index + 1}aaaaaaaaaaa`,
        name: `kept-${upload.name}`,
        mediaType: "text/plain",
        sizeBytes: 5,
        sha256: "a".repeat(64),
        addedAt: "2026-10-16T00:00:00Z",
      }));
    });

    await waitFor(() => expect(project.sent()).toContain('"fileId":"f2aaaaaaaaaaa"'));
    expect(batches).toEqual([["a.txt", "b.txt"]]);
    expect(project.sent()).toContain("kept-a.txt");
  });

  it("keeps a sent file with its chat while the user keeps chat attachments out of the project's files", async () => {
    const added: string[] = [];
    const sink = { add: (uploads: readonly { readonly name: string }[]) => Promise.resolve(uploads.map((upload) => (added.push(upload.name), null))) };
    let keep = false;
    const adapter = new DocumentChatAttachmentAdapter(new ChatAttachmentSourceStore(null), () => keep ? sink : null);
    const file = new File(["notes"], "a.txt", { type: "text/plain" });
    Object.defineProperty(file, "arrayBuffer", { value: () => Promise.resolve(new TextEncoder().encode("notes").buffer) });

    const sent = await adapter.send(await adapter.add({ file }));

    expect(added).toEqual([]);
    expect(JSON.stringify(sent)).not.toContain("fileId");

    keep = true;
    await expect(adapter.send(await adapter.add({ file }))).rejects.toBeInstanceOf(ChatAttachmentRefusedError);
    expect(added).toEqual(["a.txt"]);
  });

  it("fails the send of a file the project refused, so the composer keeps the message", async () => {
    const adapter = new DocumentChatAttachmentAdapter(new ChatAttachmentSourceStore(null), () => ({ add: (uploads) => Promise.resolve(uploads.map(() => null)) }));
    const file = new File(["notes"], "a.txt", { type: "text/plain" });
    Object.defineProperty(file, "arrayBuffer", { value: () => Promise.resolve(new TextEncoder().encode("notes").buffer) });

    const pending = await adapter.add({ file });

    await expect(adapter.send(pending)).rejects.toBeInstanceOf(ChatAttachmentRefusedError);
  });
});

function sendInProject(take: (uploads: readonly { readonly name: string }[]) => readonly (Record<string, unknown> | null)[]): { readonly sent: () => string }
{
  let sent = "";

  const model: ChatModelAdapter = {
    async *run({ messages })
    {
      sent = JSON.stringify(messages.at(-1));
      await Promise.resolve();

      yield { content: [], status: { type: "complete", reason: "stop" } };
    },
  };

  const sink = {
    add: async (uploads: readonly { readonly name: string; readonly bytes: Promise<Uint8Array> }[]) => {
      await Promise.all(uploads.map((upload) => upload.bytes));

      return take(uploads) as never;
    },
  };

  const text = (name: string, delay: number): File => {
    const file = new File(["notes"], name, { type: "text/plain" });
    const bytes = new TextEncoder().encode("notes").buffer;
    Object.defineProperty(file, "arrayBuffer", { value: () => new Promise((resolve) => setTimeout(() => resolve(bytes), delay)) });

    return file;
  };

  function Send()
  {
    const aui = useAui();
    const started = useRef(false);

    useEffect(() => {
      if (started.current) {
        return;
      }

      started.current = true;
      aui.composer.setText("Use these");
      void aui.composer.addAttachment(text("a.txt", 0)).then(() => aui.composer.addAttachment(text("b.txt", 20))).then(() => aui.composer.send());
    }, [aui]);

    return null;
  }

  function Harness()
  {
    const runtime = useLocalRuntime(model, { adapters: { attachments: new DocumentChatAttachmentAdapter(new ChatAttachmentSourceStore(null), () => sink) } });

    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Send />
      </AssistantRuntimeProvider>
    );
  }

  render(<Harness />);

  return { sent: () => sent };
}
