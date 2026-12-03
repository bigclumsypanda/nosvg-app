// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { useFrameLayerSelection } from "@/Views/Hooks/App/useFrameLayerSelection";

const FRAME_A = "frame-a" as FrameId;
const FRAME_B = "frame-b" as FrameId;

describe("useFrameLayerSelection", () => {
  it("keeps a layer picked in another frame once that frame becomes active", () => {
    let active: FrameId = FRAME_A;

    const { result, rerender } = renderHook(() =>
      useFrameLayerSelection({
        activeFrameId: active,
        selectFrame: (frameId) => {
          active = frameId;
        },
      })
    );

    act(() => {
      result.current.selectFrame(FRAME_B);
      result.current.setSelectedLayerIds(["door"]);
    });

    rerender();

    expect(active).toBe(FRAME_B);
    expect(result.current.selectedLayerIds).toEqual(["door"]);
  });

  it("drops the selection when another frame becomes active", () => {
    let active: FrameId = FRAME_A;

    const { result, rerender } = renderHook(() =>
      useFrameLayerSelection({
        activeFrameId: active,
        selectFrame: (frameId) => {
          active = frameId;
        },
      })
    );

    act(() => result.current.setSelectedLayerIds(["wall"]));

    expect(result.current.selectedLayerIds).toEqual(["wall"]);

    active = FRAME_B;
    rerender();

    expect(result.current.selectedLayerIds).toEqual([]);
  });
});
