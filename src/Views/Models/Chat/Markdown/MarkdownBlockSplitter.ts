import { MARKDOWN_BLOCK_PATTERNS } from "../Config/MarkdownBlockConfig";

export class MarkdownBlockSplitter
{
  static split(text: string): string[]
  {
    const blocks: string[] = [];
    let current: string[] = [];
    let openFence: string | null = null;
    let afterBlankLine = false;

    for (const line of text.split("\n")) {
      const startsNewBlock = openFence === null && afterBlankLine && MarkdownBlockSplitter.opensBlock(line);

      if (startsNewBlock && current.length > 0) {
        blocks.push(current.join("\n"));
        current = [];
      }

      current.push(line);
      openFence = MarkdownBlockSplitter.nextFence(openFence, line);
      afterBlankLine = MARKDOWN_BLOCK_PATTERNS.blankLine.test(line);
    }

    blocks.push(current.join("\n"));

    return blocks;
  }

  private static opensBlock(line: string): boolean
  {
    return MARKDOWN_BLOCK_PATTERNS.unindented.test(line) && !MARKDOWN_BLOCK_PATTERNS.listItem.test(line);
  }

  private static nextFence(openFence: string | null, line: string): string | null
  {
    const fence = MARKDOWN_BLOCK_PATTERNS.fence.exec(line)?.[1];

    if (fence === undefined) {
      return openFence;
    }

    if (openFence === null) {
      return fence;
    }

    const closes = fence[0] === openFence[0] && fence.length >= openFence.length && line.trim() === fence;

    return closes ? null : openFence;
  }
}
