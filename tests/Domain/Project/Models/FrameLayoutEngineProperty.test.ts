import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { FrameLayoutEngine } from "@/Domain/Project/Models/FrameLayoutEngine";
import { FrameOverlapChecker } from "@/Domain/Project/Models/FrameOverlapChecker";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { PROPERTY_TEST_OPTIONS } from "@test/property-testing";

function id(value: number): FrameId
{
  return `frame-${value}` as FrameId;
}

const rectArbitrary = fc.record({
  x: fc.integer({ min: 0, max: 1200 }),
  y: fc.integer({ min: 0, max: 1200 }),
  width: fc.integer({ min: 8, max: 400 }),
  height: fc.integer({ min: 8, max: 400 }),
});

const pushArbitrary = fc.record({
  dx: fc.integer({ min: -400, max: 400 }),
  dy: fc.integer({ min: -400, max: 400 }),
});

describe("FrameLayoutEngine properties", () => {
  it("every successful proposal satisfies the gap invariant", () => {
    fc.assert(
      fc.property(fc.array(rectArbitrary, { minLength: 1, maxLength: 5 }), pushArbitrary, fc.integer({ min: 0, max: 4 }), (rects, push, initiatorIndex) => {
        const entries = rects.map((rect, index) => ({ id: id(index), rect }));
        const frameOrder = entries.map((entry) => entry.id);
        const initiator = entries[initiatorIndex % entries.length];

        if (initiator === undefined) {
          return;
        }

        const proposedRect: FrameRect = {
          x: initiator.rect.x + push.dx,
          y: initiator.rect.y + push.dy,
          width: initiator.rect.width,
          height: initiator.rect.height,
        };

        const result = FrameLayoutEngine.resolve({ entries, frameOrder, initiatingId: initiator.id, proposedRect, push });

        if (result.ok) {
          const resolved = Object.entries(result.proposal.rects).map(([frameId, rect]) => ({ id: frameId as FrameId, rect }));
          expect(FrameOverlapChecker.satisfies(resolved)).toBe(true);
        }
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });

  it("resolution is deterministic for identical input", () => {
    fc.assert(
      fc.property(fc.array(rectArbitrary, { minLength: 1, maxLength: 5 }), pushArbitrary, (rects, push) => {
        const entries = rects.map((rect, index) => ({ id: id(index), rect }));
        const frameOrder = entries.map((entry) => entry.id);
        const initiator = entries[0];

        if (initiator === undefined) {
          return;
        }

        const request = { entries, frameOrder, initiatingId: initiator.id, proposedRect: initiator.rect, push };
        const first = FrameLayoutEngine.resolve(request);
        const second = FrameLayoutEngine.resolve({ ...request, entries: entries.map((entry) => ({ ...entry, rect: { ...entry.rect } })) });

        expect(second).toEqual(first);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });

  it("never mutates the input snapshot", () => {
    fc.assert(
      fc.property(fc.array(rectArbitrary, { minLength: 1, maxLength: 5 }), pushArbitrary, (rects, push) => {
        const entries = rects.map((rect, index) => ({ id: id(index), rect }));
        const frameOrder = entries.map((entry) => entry.id);
        const initiator = entries[0];

        if (initiator === undefined) {
          return;
        }

        const before = JSON.stringify(entries);
        FrameLayoutEngine.resolve({ entries, frameOrder, initiatingId: initiator.id, proposedRect: { ...initiator.rect, x: initiator.rect.x + push.dx, y: initiator.rect.y + push.dy }, push });

        expect(JSON.stringify(entries)).toBe(before);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});
