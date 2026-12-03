import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { TEXT_ALIGNS, TEXT_BOX_WIDTH_RANGE } from "@/Domain/Text/Config/TextBoxConfig";
import { TEXT_FONT_SIZE_RANGE, TEXT_FONT_WEIGHTS } from "@/Domain/Text/Config/TextFonts";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";
import { Input } from "@/Views/Components/Ui/input";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { TEXT_ALIGN_ICONS } from "@/Views/Models/Editor/Text/Config/TextAlignIcons";
import type { TextRunRowProps } from "@/Views/Models/Editor/Text/Interfaces/TextRunRowProps";
import { TextRunFieldFormat } from "@/Views/Models/Editor/Text/Models/TextRunFieldFormat";

import { FontPicker } from "./FontPicker";

export function TextRunRow({ run, ordinal, onEdit }: TextRunRowProps)
{
  const { t } = useTranslation("editor");
  const [draft, setDraft] = useState(run.content);
  const [widthDraft, setWidthDraft] = useState(TextRunFieldFormat.widthText(run.width));

  useEffect(() => setDraft(run.content), [run.content]);
  useEffect(() => setWidthDraft(TextRunFieldFormat.widthText(run.width)), [run.width]);

  const font = TextFontCatalog.byId(TextFontCatalog.idForFamily(run.fontFamily));
  const weights = font === undefined ? TEXT_FONT_WEIGHTS : TextFontCatalog.weightsOf(font);

  const commitContent = (): void => {
    if (draft !== run.content) {
      onEdit(run, { content: draft });
    }
  };

  const commitWidth = (): void => {
    const width = TextRunFieldFormat.parseWidth(widthDraft);

    if (width === undefined) {
      setWidthDraft(TextRunFieldFormat.widthText(run.width));

      return;
    }

    if (width !== (run.width ?? null)) {
      onEdit(run, { width });
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-text-run={run.id ?? `index-${run.index}`}>
      {ordinal !== null && <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("text.runLabel", { index: ordinal })}</span>}
      <Textarea
        aria-label={t("text.content")}
        className="min-h-14 px-2 py-1.5 text-xs"
        rows={Math.min(8, Math.max(2, draft.split("\n").length))}
        title={t("text.contentHint")}
        value={draft}
        onBlur={commitContent}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            commitContent();
          }
        }}
      />
      <div className="grid grid-cols-[1fr_auto] gap-1.5">
        <FontPicker
          ariaLabel={t("text.font")}
          className="w-full"
          customFamily={run.fontFamily}
          value={font?.id}
          onChange={(fontId) =>
            onEdit(run, {
              fontFamily: TextFontCatalog.familyOf(fontId),
              fontWeight: TextFontCatalog.resolveWeight(TextFontCatalog.byId(fontId), run.fontWeight),
            })}
        />
        <Input
          aria-label={t("text.size")}
          className="h-7 w-16 px-2 text-xs"
          inputMode="decimal"
          max={TEXT_FONT_SIZE_RANGE.maximum}
          min={TEXT_FONT_SIZE_RANGE.minimum}
          type="number"
          value={run.fontSize ?? ""}
          onChange={(event) => {
            const size = Number(event.currentTarget.value);
            const valid = Number.isFinite(size) && size >= TEXT_FONT_SIZE_RANGE.minimum && size <= TEXT_FONT_SIZE_RANGE.maximum;

            if (valid) {
              onEdit(run, { fontSize: String(size) });
            }
          }}
        />
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] gap-1.5">
        <ToggleGroup
          aria-label={t("text.align")}
          size="sm"
          spacing={0}
          type="single"
          value={run.align}
          variant="outline"
          onValueChange={(next) => {
            if (TextRunFieldFormat.isAlign(next)) {
              onEdit(run, { align: next });
            }
          }}
        >
          {TEXT_ALIGNS.map((align) => {
            const Icon = TEXT_ALIGN_ICONS[align];

            return (
              <ToggleGroupItem
                key={align}
                aria-label={t(`text.aligns.${align}`)}
                className="h-6 w-7 min-w-0 px-0"
                title={align === "justify" ? t("text.alignHint") : t(`text.aligns.${align}`)}
                value={align}
              >
                <Icon className="size-3.5" />
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
        <Input
          aria-label={t("text.width")}
          className="h-6 min-w-0 px-2 text-[11px]"
          inputMode="decimal"
          max={TEXT_BOX_WIDTH_RANGE.maximum}
          min={TEXT_BOX_WIDTH_RANGE.minimum}
          placeholder={t("text.widthAuto")}
          title={t("text.widthHint")}
          type="number"
          value={widthDraft}
          onBlur={commitWidth}
          onChange={(event) => setWidthDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitWidth();
            }
          }}
        />
        <ToggleGroup
          aria-label={t("text.weight")}
          size="sm"
          spacing={0}
          type="single"
          value={TextFontCatalog.resolveWeight(font, run.fontWeight)}
          variant="outline"
          onValueChange={(next) => {
            if (next !== "") {
              onEdit(run, { fontWeight: next });
            }
          }}
        >
          {weights.map((weight) => (
            <ToggleGroupItem key={weight} className="h-6 px-2 text-[11px]" style={{ fontWeight: weight }} value={weight}>
              {t(`text.weights.${weight}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
}
