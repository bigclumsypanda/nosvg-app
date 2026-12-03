import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RgbaColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameBackgroundService } from "@/Application/Projects/ProjectFiles/Models/FrameBackgroundService";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { FrameLayoutService } from "@/Application/Projects/ProjectFiles/Models/FrameLayoutService";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import { InspectorPropertyRow } from "@/Views/Components/Editor/InspectorPropertyRow";
import { InspectorSection } from "@/Views/Components/Editor/InspectorSection";
import { PrefixedField } from "@/Views/Components/Editor/PrefixedField";
import { SegmentButton } from "@/Views/Components/Editor/SegmentButton";
import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import { useWorkspaceActionFailure } from "@/Views/Hooks/Editor/useWorkspaceActionFailure";
import { ParameterColorCodec } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterColorCodec";

import { PREFIXED_INPUT_CLASS } from "../../../Models/Editor/Inspector/Config/InspectorPropertyGrid";
import { DEFAULT_FRAME_BACKGROUND_COLOR } from "../../../Models/Editor/Workspace/Config/DefaultFrameBackgroundColor";
import { EditLockFieldset } from "../EditLockFieldset";

export type FrameSettingsPanelProps = {
  readonly projectFiles: OpenProjectFileService;
  readonly frame: Frame;
  readonly onChanged: () => void;
  readonly onExport?: () => void;
};

export function FrameSettingsPanel({ projectFiles, frame, onChanged, onExport }: FrameSettingsPanelProps)
{
  const { t } = useTranslation("editor");
  const panelRef = useRef<HTMLDivElement>(null);
  const [nameDraft, setNameDraft] = useState(frame.name);
  const [widthDraft, setWidthDraft] = useState(String(Math.round(frame.rect.width)));
  const [heightDraft, setHeightDraft] = useState(String(Math.round(frame.rect.height)));
  const [colorDraft, setColorDraft] = useState(frame.background.mode === "solid" ? frame.background.color : DEFAULT_FRAME_BACKGROUND_COLOR);
  const { failure, run } = useWorkspaceActionFailure();
  const parsedDraft = ParameterColorCodec.parse(colorDraft);
  const pickerColor = parsedDraft ?? { r: 255, g: 255, b: 255, a: 1 };
  const swatch = parsedDraft === null ? DEFAULT_FRAME_BACKGROUND_COLOR : colorDraft;

  useEffect(() => {
    if (panelRef.current?.contains(document.activeElement) === true) {
      return;
    }

    setNameDraft(frame.name);
    setWidthDraft(String(Math.round(frame.rect.width)));
    setHeightDraft(String(Math.round(frame.rect.height)));
    setColorDraft(frame.background.mode === "solid" ? frame.background.color : DEFAULT_FRAME_BACKGROUND_COLOR);
  }, [frame]);

  const coordinatorOf = (): NonNullable<ReturnType<OpenProjectFileService["coordinator"]>> => {
    const coordinator = projectFiles.coordinator();

    if (coordinator === null) {
      throw new Error("no open project");
    }

    return coordinator;
  };

  const submitName = (): void => {
    run(() => {
      FrameCrudService.renameFrame(coordinatorOf(), frame.id, nameDraft);
      onChanged();
    });
  };

  const submitSize = (): void => {
    run(() => {
      const width = Number(widthDraft);
      const height = Number(heightDraft);

      if (!Number.isFinite(width) || !Number.isFinite(height)) {
        throw new Error("width and height must be numbers");
      }

      FrameLayoutService.resizeFrame(coordinatorOf(), frame.id, { x: frame.rect.x, y: frame.rect.y, width, height }, "bottom-right");
      onChanged();
    });
  };

  const submitBackground = (mode: "solid" | "transparent"): void => {
    run(() => {
      if (mode === "solid") {
        const current = coordinatorOf().state.frames.find((candidate) => candidate.id === frame.id)?.background;

        if (current?.mode === "solid" && current.color === colorDraft) {
          return;
        }
      }

      FrameBackgroundService.setFrameBackground(coordinatorOf(), frame.id, mode === "transparent" ? { mode: "transparent" } : { mode: "solid", color: colorDraft });
      onChanged();
    });
  };

  const isSolid = frame.background.mode === "solid";

  return (
    <div ref={panelRef} className="flex flex-col gap-0" data-testid="frame-settings-panel">
      <InspectorSection description={t("workspace.frameSettingsDescription")} title={t("workspace.frameSettingsTitle")}>
        <EditLockFieldset>
          <div className="flex min-w-0 flex-col gap-1">
            <InspectorPropertyRow htmlFor="frame-settings-name" label={t("workspace.frameNameShort")}>
              <Input
                id="frame-settings-name"
                aria-label={t("workspace.frameName")}
                className="h-7 min-w-0 text-xs"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onBlur={submitName}
              />
            </InspectorPropertyRow>
            <InspectorPropertyRow htmlFor="frame-settings-width" label={t("workspace.frameSizeLabel")}>
              <PrefixedField prefix="W">
                <Input
                  id="frame-settings-width"
                  aria-label={t("workspace.frameWidth")}
                  className={PREFIXED_INPUT_CLASS}
                  inputMode="decimal"
                  value={widthDraft}
                  onChange={(event) => setWidthDraft(event.target.value)}
                  onBlur={submitSize}
                />
              </PrefixedField>
              <PrefixedField prefix="H">
                <Input
                  id="frame-settings-height"
                  aria-label={t("workspace.frameHeight")}
                  className={PREFIXED_INPUT_CLASS}
                  inputMode="decimal"
                  value={heightDraft}
                  onChange={(event) => setHeightDraft(event.target.value)}
                  onBlur={submitSize}
                />
              </PrefixedField>
            </InspectorPropertyRow>
            <InspectorPropertyRow label={t("workspace.backgroundMode")}>
              <div className="grid h-7 w-full grid-cols-2 gap-0.5 rounded-md bg-muted p-0.5" role="group" aria-label={t("workspace.backgroundMode")}>
                <SegmentButton pressed={isSolid} onClick={() => submitBackground("solid")}>
                  {t("workspace.backgroundSolid")}
                </SegmentButton>
                <SegmentButton pressed={!isSolid} onClick={() => submitBackground("transparent")}>
                  {t("workspace.backgroundTransparent")}
                </SegmentButton>
              </div>
            </InspectorPropertyRow>
            {isSolid && (
              <InspectorPropertyRow htmlFor="frame-settings-color" label={t("workspace.backgroundColorShort")}>
                <div className="flex h-7 w-full min-w-0 items-center gap-1.5 rounded-md border border-input bg-background pr-1 pl-1 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                  <Popover
                    onOpenChange={(open) => {
                      if (!open) {
                        submitBackground("solid");
                      }
                    }}
                  >
                    <PopoverTrigger asChild>
                      <button
                        aria-label={t("workspace.backgroundColorPicker")}
                        className="size-5 shrink-0 overflow-hidden rounded-[4px] border border-black/10 bg-[linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%)] bg-size-[8px_8px] outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/15"
                        type="button"
                      >
                        <span aria-hidden="true" className="block size-full" style={{ backgroundColor: swatch }} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-56 p-2" side="left" onPointerUp={() => submitBackground("solid")}>
                      <RgbaColorPicker
                        className="w-full"
                        color={pickerColor}
                        onChange={(next) => setColorDraft(ParameterColorCodec.format(next, ParameterColorCodec.hasAlpha(colorDraft)))}
                        style={{ height: "10rem", width: "100%" }}
                      />
                    </PopoverContent>
                  </Popover>
                  <Input
                    id="frame-settings-color"
                    aria-label={t("workspace.backgroundColor")}
                    className="h-6 min-w-0 flex-1 border-0 bg-transparent px-0 font-mono text-[11px] uppercase shadow-none focus-visible:ring-0 dark:bg-transparent"
                    spellCheck={false}
                    value={colorDraft}
                    onChange={(event) => setColorDraft(event.target.value)}
                    onBlur={() => submitBackground("solid")}
                  />
                </div>
              </InspectorPropertyRow>
            )}
          </div>
        </EditLockFieldset>
        {onExport !== undefined && (
          <Button
            className="h-7 w-full justify-center gap-2 px-2 text-xs"
            data-testid="frame-export-button"
            type="button"
            variant="outline"
            onClick={onExport}
          >
            <Download aria-hidden="true" className="size-3.5" />
            {t("workspace.exportFrame")}
          </Button>
        )}
        {failure !== null && (
          <p className="text-xs text-destructive" role="alert">
            {failure}
          </p>
        )}
      </InspectorSection>
    </div>
  );
}
