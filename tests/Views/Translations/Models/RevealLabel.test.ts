import { describe, expect, it } from "vitest";

import { RevealLabel } from "@/Views/Translations/Models/RevealLabel";

describe("RevealLabel", () => {
  it("names the file manager of each system", () => {
    expect(RevealLabel.key("MacIntel")).toBe("home:revealMac");
    expect(RevealLabel.key("Win32")).toBe("home:revealWindows");
    expect(RevealLabel.key("Linux x86_64")).toBe("home:reveal");
  });
});
