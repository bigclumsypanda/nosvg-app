import { describe, expect, it } from "vitest";

import { MarkdownBlockSplitter } from "@/Views/Models/Chat/Markdown/MarkdownBlockSplitter";

describe("MarkdownBlockSplitter", () => {
  it("splits paragraphs and headings at blank lines and keeps the text lossless", () => {
    const text = "# Plan\n\nFirst paragraph\nstill first.\n\nSecond paragraph";
    const blocks = MarkdownBlockSplitter.split(text);

    expect(blocks).toEqual(["# Plan\n", "First paragraph\nstill first.\n", "Second paragraph"]);
    expect(blocks.join("\n")).toBe(text);
  });

  it("never splits inside a fenced code block", () => {
    const text = "```svg\n<g>\n\nHello\n```\n\nAfter";

    expect(MarkdownBlockSplitter.split(text)).toEqual(["```svg\n<g>\n\nHello\n```\n", "After"]);
  });

  it("keeps an unterminated streaming fence as the trailing block", () => {
    expect(MarkdownBlockSplitter.split("Intro\n\n~~~\ncode\n\nmore")).toEqual(["Intro\n", "~~~\ncode\n\nmore"]);
  });

  it("closes a fence only with a run of the same character at least as long", () => {
    const text = "````\n```\n\nstill code\n````\n\nAfter";

    expect(MarkdownBlockSplitter.split(text)).toEqual(["````\n```\n\nstill code\n````\n", "After"]);
  });

  it("keeps loose lists and indented continuations in one block", () => {
    const text = "1. one\n\n2. two\n\n   continued\n- three\n\nDone";

    expect(MarkdownBlockSplitter.split(text)).toEqual(["1. one\n\n2. two\n\n   continued\n- three\n", "Done"]);
  });

  it("returns a single empty block for empty text", () => {
    expect(MarkdownBlockSplitter.split("")).toEqual([""]);
  });
});
