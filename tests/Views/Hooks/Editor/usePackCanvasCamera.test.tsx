// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";
import { usePackCanvasCamera } from "@/Views/Hooks/Editor/usePackCanvasCamera";
import { CameraRig } from "@/Views/Models/Editor/Preview/CameraRig";
import { CAMERA_INITIAL_FOCUS_SETTLE_MS } from "@/Views/Models/Editor/Preview/Config/CameraAnimationConfig";
import type { CameraViewportSize } from "@/Views/Models/Editor/Preview/Types/CameraViewportSize";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

const VIEWPORT = { width: 1200, height: 800 };

type CameraProps = {
  readonly projectId: ProjectId;
  readonly activeFrameId: FrameId | null;
};

function reducedMotion(): void
{
  window.matchMedia = vi.fn().mockImplementation((query: string) =>
    ({
      matches: query.includes("reduce"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }) as MediaQueryList
  );
}

function openTwoFrameProject(name: string): ProjectFile
{
  const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
  const project = service.createProject(name);
  const packId = project.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  const coordinator = service.coordinator();

  if (coordinator === null) {
    throw new Error("expected a coordinator");
  }

  const activeId = project.packs[0]?.frameOrder[0];

  if (activeId === undefined) {
    throw new Error("expected one frame");
  }

  FrameCrudService.createFrame(coordinator, { packId, activeFrameId: activeId });
  const current = service.current();

  if (current === null || current.frames.length !== 2) {
    throw new Error("expected two frames");
  }

  return current;
}

function frameOrThrow(frames: readonly Frame[], index: number): Frame
{
  const frame = frames[index];

  if (frame === undefined) {
    throw new Error("expected a frame");
  }

  return frame;
}

function settleCamera(): void
{
  act(() => {
    vi.advanceTimersByTime(CAMERA_INITIAL_FOCUS_SETTLE_MS + 100);
  });
}

describe("usePackCanvasCamera initial focus", () => {
  it("focuses the active frame when the project opens", () => {
    vi.useFakeTimers();
    reducedMotion();
    const project = openTwoFrameProject("Site");
    const active = frameOrThrow(project.frames, 0);

    const { result } = renderHook(() =>
      usePackCanvasCamera({
        viewportSize: VIEWPORT,
        orderedFrames: project.frames,
        projectId: project.id,
        activeFrameId: active.id,
      })
    );

    settleCamera();

    expect(result.current.camera).toEqual(CameraRig.fitCamera(VIEWPORT, [active.rect]));
  });

  it("falls back to the pack fit without a known active frame", () => {
    vi.useFakeTimers();
    reducedMotion();
    const project = openTwoFrameProject("Site");

    const { result } = renderHook(() =>
      usePackCanvasCamera({
        viewportSize: VIEWPORT,
        orderedFrames: project.frames,
        projectId: project.id,
        activeFrameId: null,
      })
    );

    settleCamera();

    expect(result.current.camera).toEqual(CameraRig.fitCamera(VIEWPORT, project.frames.map((frame) => frame.rect)));
  });

  it("leaves the camera alone on frame switches but refocuses on project open", () => {
    vi.useFakeTimers();
    reducedMotion();
    const first = openTwoFrameProject("First");
    const second = openTwoFrameProject("Second");
    const firstActive = frameOrThrow(first.frames, 0);
    const firstOther = frameOrThrow(first.frames, 1);
    const secondActive = frameOrThrow(second.frames, 0);

    const { result, rerender } = renderHook(({ projectId, activeFrameId }: CameraProps) =>
      usePackCanvasCamera({
        viewportSize: VIEWPORT,
        orderedFrames: projectId === first.id ? first.frames : second.frames,
        projectId,
        activeFrameId,
      }), { initialProps: { projectId: first.id, activeFrameId: firstActive.id } });

    settleCamera();

    const opened = CameraRig.fitCamera(VIEWPORT, [firstActive.rect]);
    expect(result.current.camera).toEqual(opened);

    rerender({ projectId: first.id, activeFrameId: firstOther.id });
    expect(result.current.camera).toEqual(opened);

    rerender({ projectId: second.id, activeFrameId: secondActive.id });
    settleCamera();
    expect(result.current.camera).toEqual(CameraRig.fitCamera(VIEWPORT, [secondActive.rect]));
  });

  it("focuses with the settled viewport, not a transient one", () => {
    vi.useFakeTimers();
    reducedMotion();
    const project = openTwoFrameProject("Site");
    const active = frameOrThrow(project.frames, 0);

    const { result, rerender } = renderHook(({ viewportSize }: { readonly viewportSize: CameraViewportSize }) =>
      usePackCanvasCamera({
        viewportSize,
        orderedFrames: project.frames,
        projectId: project.id,
        activeFrameId: active.id,
      }), { initialProps: { viewportSize: { width: 365, height: 315 } } });

    rerender({ viewportSize: VIEWPORT });
    settleCamera();

    expect(result.current.camera).toEqual(CameraRig.fitCamera(VIEWPORT, [active.rect]));
  });

  it("leaves a camera the user already moved alone", () => {
    vi.useFakeTimers();
    reducedMotion();
    const project = openTwoFrameProject("Site");
    const active = frameOrThrow(project.frames, 0);

    const { result } = renderHook(() =>
      usePackCanvasCamera({
        viewportSize: VIEWPORT,
        orderedFrames: project.frames,
        projectId: project.id,
        activeFrameId: active.id,
      })
    );

    act(() => {
      result.current.panBy({ x: 100, y: 50 });
    });

    settleCamera();

    expect(result.current.camera).toEqual({ zoom: 1, pan: { x: 100, y: 50 } });
  });
});
