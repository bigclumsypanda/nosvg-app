import { describe, expect, it } from "vitest";

import { ReferenceAdvertisingPolicy } from "@/Application/Agents/Models/ReferenceAdvertisingPolicy";

describe("ReferenceAdvertisingPolicy", () => {
  it("pins a new chat to the current library switch", () => {
    expect(ReferenceAdvertisingPolicy.decide({ pinned: null, isNewChat: true, enabled: true })).toEqual({ advertise: true, pin: true });
    expect(ReferenceAdvertisingPolicy.decide({ pinned: null, isNewChat: true, enabled: false })).toEqual({ advertise: false, pin: false });
  });

  it("keeps a pinned chat unchanged when the library switch flips", () => {
    expect(ReferenceAdvertisingPolicy.decide({ pinned: true, isNewChat: false, enabled: false })).toEqual({ advertise: true, pin: null });
    expect(ReferenceAdvertisingPolicy.decide({ pinned: false, isNewChat: false, enabled: true })).toEqual({ advertise: false, pin: null });
  });

  it("treats an existing unpinned chat as started without references", () => {
    expect(ReferenceAdvertisingPolicy.decide({ pinned: null, isNewChat: false, enabled: true })).toEqual({ advertise: false, pin: false });
  });
});
