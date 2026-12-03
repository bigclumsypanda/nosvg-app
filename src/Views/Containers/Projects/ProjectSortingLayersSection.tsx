import { Layers } from "lucide-react";
import { type FormEvent, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { SortingLayerService } from "@/Application/Projects/SortingLayers/Models/SortingLayerService";
import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { useReorderAnimation } from "../../Hooks/Projects/useReorderAnimation";
import type { ProjectSortingLayersSectionProps } from "../../Models/Projects/Interfaces/ProjectSortingLayersSectionProps";
import { SortingLayerListView } from "../../Models/Projects/SortingLayers/SortingLayerListView";
import { SortingLayerListItem } from "./SortingLayerListItem";

export function ProjectSortingLayersSection({ projectFile, projectFiles, onProjectChange, onNotice, onError }: ProjectSortingLayersSectionProps)
{
  const { t } = useTranslation();
  const { locked } = useEditLock();
  const listRef = useRef<HTMLUListElement>(null);
  const [newName, setNewName] = useState("");
  const rows = useMemo(() => SortingLayerListView.rows(projectFile), [projectFile]);
  const atLimit = rows.length >= SORTING_LAYER_LIMITS.maxLayers;
  const canAdd = SortingLayerCatalog.isValidName(newName.trim()) && !atLimit;

  useReorderAnimation(listRef, rows.map((row) => row.layer.id).join("|"));

  const apply = (change: (coordinator: ProjectTransactionCoordinator) => void, notice: string | null): boolean => {
    const coordinator = projectFiles.coordinator();

    if (locked) {
      onError(t("editor:editLock.agentHint"));

      return false;
    }

    if (coordinator === null) {
      onError(t("project:settingsNoProject"));

      return false;
    }

    try {
      change(coordinator);
      onProjectChange(coordinator.state);
      onError(null);
      onNotice(notice);

      return true;
    } catch (error) {
      onError(t(SortingLayerListView.errorKey(error)));

      return false;
    }
  };

  const add = (event: FormEvent): void => {
    event.preventDefault();

    if (!canAdd) {
      return;
    }

    const name = newName.trim();

    if (apply((coordinator) => SortingLayerService.add(coordinator, name), t("project:sortingLayers.added", { name }))) {
      setNewName("");
    }
  };

  return (
    <PageSection
      icon={Layers}
      description={t("project:sortingLayers.description")}
      testId="project-sorting-layers-section"
      title={t("project:sortingLayers.title")}
    >
      <p className="text-[11px] text-muted-foreground">{t("project:sortingLayers.hint")}</p>

      <div className="flex flex-col rounded-md border px-2 py-1">
        <span className="flex justify-between py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
          <span>{t("project:sortingLayers.front")}</span>
          <span>{t("project:sortingLayers.frontHint")}</span>
        </span>
        <ul ref={listRef} className="flex flex-col border-y" data-testid="sorting-layer-list">
          {rows.map((row) => (
            <SortingLayerListItem
              key={row.layer.id}
              disabled={false}
              row={row}
              onMoveBack={() => apply((coordinator) => SortingLayerService.move(coordinator, row.layer.id, row.depth - 2), null)}
              onMoveFront={() => apply((coordinator) => SortingLayerService.move(coordinator, row.layer.id, row.depth), null)}
              onRemove={() => apply((coordinator) => SortingLayerService.remove(coordinator, row.layer.id), t("project:sortingLayers.deleted", { name: row.layer.name }))}
              onRename={(name) => apply((coordinator) => SortingLayerService.rename(coordinator, row.layer.id, name), null)}
            />
          ))}
        </ul>
        <span className="flex justify-between py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
          <span>{t("project:sortingLayers.back")}</span>
          <span>{t("project:sortingLayers.backHint")}</span>
        </span>
      </div>

      <form className="flex gap-1.5" onSubmit={add}>
        <Input
          aria-label={t("project:sortingLayers.newName")}
          className="h-7 min-w-0 flex-1 text-xs md:text-xs"
          data-testid="sorting-layer-new-name"
          disabled={atLimit}
          maxLength={SORTING_LAYER_LIMITS.maxNameLength}
          placeholder={atLimit ? t("project:sortingLayers.limit", { count: SORTING_LAYER_LIMITS.maxLayers }) : t("project:sortingLayers.newPlaceholder")}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <Button className="h-7 px-2 text-xs" data-testid="sorting-layer-add" disabled={!canAdd} size="sm" type="submit" variant="outline">
          {t("project:sortingLayers.add")}
        </Button>
      </form>
    </PageSection>
  );
}
