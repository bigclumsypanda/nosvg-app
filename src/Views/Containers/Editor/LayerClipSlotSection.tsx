import { useTranslation } from "react-i18next";

import { LayerClipSlotEditor } from "@/Domain/Layers/Models/LayerClipSlotEditor";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import type { LayerClipSlotSectionProps } from "@/Views/Models/Editor/Layers/Interfaces/LayerClipSlotSectionProps";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";

const NO_SLOT = "none";

export function LayerClipSlotSection({ session, layerId, childCount }: LayerClipSlotSectionProps)
{
  const { t } = useTranslation("editor");
  const artwork = session.engine.treeState().artwork;
  const options = LayerClipSlotEditor.options(artwork, layerId);
  const current = LayerClipSlotEditor.current(artwork, layerId);

  if (options.length === 0) {
    return null;
  }

  const named = options.filter((option) => option.id !== undefined);
  const unnamed = options.filter((option) => option.id === undefined);
  const selected = options.find((option) => option.id !== undefined && option.id === current);

  const choose = (value: string): void => {
    const index = value === NO_SLOT ? null : Number(value);
    const operations = LayerClipSlotEditor.operations(session.engine.treeState().artwork, layerId, index);

    if (operations.length > 0) {
      InspectorEditCoordinator.for(session.engine).submit({ operations, label: t("clip.historyLabel") });
    }
  };

  return (
    <InspectorSection description={t("clip.description")} testId="inspector-clip" title={t("clip.title")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">{t("clip.childCount", { count: childCount })}</span>
        <Select value={selected === undefined ? NO_SLOT : String(selected.index)} onValueChange={choose}>
          <SelectTrigger aria-label={t("clip.slot")} className="h-7 w-44 px-2 text-xs data-[size=sm]:h-7" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" position="popper">
            <SelectItem className="text-xs" value={NO_SLOT}>{t("clip.none")}</SelectItem>
            {named.map((option) => (
              <SelectItem key={option.index} className="text-xs" value={String(option.index)}>
                #{option.id}
              </SelectItem>
            ))}
            {unnamed.length > 0 && (
              <SelectGroup>
                <SelectLabel>{t("clip.unnamedGroup")}</SelectLabel>
                {unnamed.map((option) => (
                  <SelectItem key={option.index} className="text-xs" value={String(option.index)}>
                    {t("clip.unnamedShape", { element: option.elementName, index: option.index + 1 })}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
          </SelectContent>
        </Select>
      </div>
      {current !== null && selected === undefined && <p className="text-[11px] text-destructive">{t("clip.missing", { id: current })}</p>}
    </InspectorSection>
  );
}
