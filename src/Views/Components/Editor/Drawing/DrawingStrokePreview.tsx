import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

const VIEW_BOX = { width: 240, height: 76 } as const;

const SAMPLE_PATH = "M18 54C54 14 82 62 120 38S186 10 222 26";

export type DrawingStrokePreviewProps = {
  readonly tool: DrawingToolKind;
  readonly brush: DrawingBrush;
};

export function DrawingStrokePreview({ tool, brush }: DrawingStrokePreviewProps)
{
  const { t } = useTranslation("editor");
  const filterId = "drawing-preview-blur";
  const blurred = brush.softness > 0;
  const isTextTool = tool === "text";
  let mark: ReactNode;

  if (isTextTool) {
    mark = (
      <text
        dominantBaseline="middle"
        fill={brush.color}
        fontSize={Math.min(brush.width, VIEW_BOX.height - 16)}
        opacity={brush.opacity}
        textAnchor="middle"
        x={VIEW_BOX.width / 2}
        y={VIEW_BOX.height / 2}
      >
        Abc
      </text>
    );
  } else {
    mark = (
      <path
        d={SAMPLE_PATH}
        fill="none"
        filter={blurred ? `url(#${filterId})` : undefined}
        opacity={brush.opacity}
        stroke={tool === "eraser" ? "currentColor" : brush.color}
        strokeDasharray={brush.dash > 0 ? `${brush.dash} ${brush.dash}` : undefined}
        strokeLinecap={brush.cap}
        strokeLinejoin={brush.cap === "butt" ? "miter" : "round"}
        strokeWidth={Math.min(brush.width, VIEW_BOX.height - 8)}
      />
    );
  }

  return (
    <div
      className="flex h-16 items-center justify-center overflow-hidden rounded-md border bg-[linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%),linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%)] bg-[length:12px_12px] bg-[position:0_0,6px_6px]"
      data-testid="drawing-stroke-preview"
    >
      <svg
        aria-label={t("drawing.preview")}
        className="h-full w-full"
        role="img"
        viewBox={`0 0 ${VIEW_BOX.width} ${VIEW_BOX.height}`}
      >
        {blurred && (
          <defs>
            <filter height="200%" id={filterId} width="200%" x="-50%" y="-50%">
              <feGaussianBlur stdDeviation={brush.softness / 2} />
            </filter>
          </defs>
        )}
        {mark}
      </svg>
    </div>
  );
}
