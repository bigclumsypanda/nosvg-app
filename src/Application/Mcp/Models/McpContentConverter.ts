import type { ImageContent, TextContent } from "@earendil-works/pi-ai";

import { MCP_IMAGE_MIME_TYPES, MCP_KEPT_NOTE_MAX_BYTES, MCP_MAX_RESULT_BYTES, MCP_TRUNCATION_MARKER } from "../Config/McpConfig";
import type { McpCallResult } from "../Interfaces/McpCallResult";
import type { McpContentBlock } from "../Interfaces/McpContentBlock";
import type { McpKeptFiles } from "../Interfaces/McpKeptFiles";
import type { McpTextBudget } from "../Interfaces/McpTextBudget";
import type { PiContentConversion } from "../Interfaces/PiContentConversion";

export class McpContentConverter
{
  static toPiContent(result: McpCallResult): PiContentConversion
  {
    const images: ImageContent[] = [];
    const notes = McpContentConverter.capText(McpContentConverter.keptNotes(result.kept), MCP_KEPT_NOTE_MAX_BYTES);
    const reserved = notes.text.length === 0 ? 0 : notes.bytes + 1;
    const text: McpTextBudget = { parts: [], remaining: MCP_MAX_RESULT_BYTES - reserved, truncated: notes.truncated };

    for (const block of result.content) {
      McpContentConverter.convertBlock(block, images, text);
    }

    if (result.structuredContent !== null && text.remaining > 0) {
      McpContentConverter.addText(text, `structured: ${McpContentConverter.serializeStructured(result.structuredContent)}`);
    }

    if (notes.text.length > 0) {
      text.parts.push(notes.text);
    }

    const content: (TextContent | ImageContent)[] = [...images];

    if (text.parts.length > 0) {
      content.unshift({ type: "text", text: text.parts.join("\n") });
    }

    if (content.length === 0) {
      content.push({ type: "text", text: "(the tool returned no content)" });
    }

    return { content, summary: McpContentConverter.summarize(text.parts, content), truncated: text.truncated };
  }

  private static convertBlock(block: McpContentBlock, images: ImageContent[], text: McpTextBudget): void
  {
    switch (block.type) {
      case "text":
      case "summary":
        McpContentConverter.addText(text, block.text);

        return;

      case "image":
        if (MCP_IMAGE_MIME_TYPES.has(block.mimeType)) {
          images.push({ type: "image", mimeType: block.mimeType, data: block.dataBase64 });

          return;
        }

        McpContentConverter.addText(text, `[image omitted: ${block.mimeType || "unknown type"} is not a picture type the model takes]`);

        return;

      case "resource":
        McpContentConverter.convertResource(block, images, text);

        return;
    }
  }

  private static convertResource(block: Extract<McpContentBlock, { type: "resource" }>, images: ImageContent[], text: McpTextBudget): void
  {
    if (block.blobBase64 !== null && block.mimeType !== null && MCP_IMAGE_MIME_TYPES.has(block.mimeType)) {
      images.push({ type: "image", mimeType: block.mimeType, data: block.blobBase64 });

      return;
    }

    if (block.text !== null) {
      McpContentConverter.addText(text, `${block.uri}:\n${block.text}`);
    }
  }

  private static addText(text: McpTextBudget, value: string): void
  {
    const separator = text.parts.length > 0 ? 1 : 0;
    const capped = McpContentConverter.capText(value, text.remaining - separator);

    text.remaining -= capped.bytes + (capped.text.length > 0 ? separator : 0);
    text.truncated ||= capped.truncated;

    if (capped.text.length > 0) {
      text.parts.push(capped.text);
    }
  }

  private static keptNotes(kept: McpKeptFiles | undefined): string
  {
    if (kept === undefined) {
      return "";
    }

    const notes: string[] = [];

    if (kept.files.length > 0) {
      notes.push(`Saved to project files: ${kept.files.map((file) => `${file.name} (fileId ${file.id})`).join(", ")}`);
    }

    if (kept.problems.length > 0) {
      notes.push(`Not saved to project files: ${kept.problems.join("; ")}`);
    }

    return notes.join("\n");
  }

  private static capText(text: string, remaining: number): { text: string; bytes: number; truncated: boolean }
  {
    if (text.length === 0) {
      return { text: "", bytes: 0, truncated: false };
    }

    const encoder = new TextEncoder();
    const encoded = encoder.encode(text);

    if (encoded.length <= remaining) {
      return { text, bytes: encoded.length, truncated: false };
    }

    const markerBytes = encoder.encode(MCP_TRUNCATION_MARKER).length;

    // A cut inside a character decodes to one replacement character (3 bytes): leave room for it.
    if (remaining < markerBytes + 4) {
      return { text: "", bytes: 0, truncated: true };
    }

    const clipped = new TextDecoder().decode(encoded.slice(0, remaining - markerBytes - 3));
    const capped = `${clipped}${MCP_TRUNCATION_MARKER}`;

    return { text: capped, bytes: encoder.encode(capped).length, truncated: true };
  }

  private static serializeStructured(value: Readonly<Record<string, unknown>>): string
  {
    try {
      return JSON.stringify(value);
    } catch {
      return "(structured content could not be serialized)";
    }
  }

  private static summarize(textParts: readonly string[], content: readonly (TextContent | ImageContent)[]): string
  {
    const firstText = textParts.find((part) => part.length > 0);

    if (firstText !== undefined) {
      return firstText.length > 200 ? `${firstText.slice(0, 200)}…` : firstText;
    }

    const images = content.filter((entry) => entry.type === "image").length;

    return images > 0 ? `${images} image result(s)` : "empty result";
  }
}
