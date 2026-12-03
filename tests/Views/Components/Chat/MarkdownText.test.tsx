// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MarkdownText } from "@/Views/Components/Chat/MarkdownText";

describe("MarkdownText", () => {
  it("renders basic Markdown while removing executable markup", () => {
    const { container } = render(
      <MarkdownText
        text={'## Done\n\n**Bold** and `code`\n\n[docs](https://example.com)\n\n<script>alert("x")</script>'}
      />,
    );

    expect(screen.getByRole("heading", { name: "Done" })).toBeInTheDocument();
    expect(screen.getByText("Bold", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("code", { selector: "code" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "docs" })).toHaveAttribute("href", "https://example.com");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onclick]")).toBeNull();
  });

  it("does not create links for unsafe URL schemes", () => {
    const { container } = render(<MarkdownText text="[bad](javascript:alert(1))" />);
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("bad");
  });

  it("renders GFM tables, task lists and fenced code", () => {
    const { container } = render(
      <MarkdownText
        text={"| a | b |\n| - | - |\n| 1 | 2 |\n\n- [x] done\n\n```ts\nconst x = 1;\n```"}
      />,
    );

    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelector("th")?.textContent).toBe("a");
    expect(container.querySelector('input[type="checkbox"]')).toBeChecked();
    expect(container.querySelector("pre code")?.textContent).toContain("const x = 1;");
  });
});
