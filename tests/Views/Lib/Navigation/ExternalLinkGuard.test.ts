// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { ExternalLinkGuard } from "@/Views/Lib/Navigation/ExternalLinkGuard";

function link(href: string): HTMLAnchorElement
{
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.target = "_blank";
  anchor.append(document.createElement("span"));
  document.body.append(anchor);

  return anchor;
}

describe("ExternalLinkGuard", () => {
  it("opens a link to another site in the system browser instead of navigating", () => {
    const opened: string[] = [];
    ExternalLinkGuard.install({ openExternalUrl: (url) => Promise.resolve(void opened.push(url)) });

    const external = new MouseEvent("click", { bubbles: true, cancelable: true });
    const anchor = link("https://platform.openai.com/api-keys");
    anchor.firstElementChild?.dispatchEvent(external);

    const internal = new MouseEvent("click", { bubbles: true, cancelable: true });
    link(`${window.location.origin}/settings`).dispatchEvent(internal);

    expect(external.defaultPrevented).toBe(true);
    expect(internal.defaultPrevented).toBe(false);
    expect(opened).toEqual(["https://platform.openai.com/api-keys"]);
  });
});
