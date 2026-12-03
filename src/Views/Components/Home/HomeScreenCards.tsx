import { FileQuestion, FileText, FolderPlus, FolderSearch, LocateFixed, type LucideIcon, X } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { HomeProjectPreviewService } from "@/Application/Home/Interfaces/HomeProjectPreviewService";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/Views/Components/Ui/alert-dialog";
import { Button } from "@/Views/Components/Ui/button";
import { Card } from "@/Views/Components/Ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/Views/Components/Ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { useHomeProjectPreview } from "@/Views/Hooks/Home/useHomeProjectPreview";
import { cn } from "@/Views/Lib/Cn/cn";
import { RevealLabel } from "@/Views/Translations/Models/RevealLabel";

import { HomeDateLabel } from "../../Models/Home/HomeDateLabel";
import type { HomeProjectCard } from "../../Models/Home/Types/HomeProjectCard";

function Thumbnail({
  preview,
  className,
}: {
  readonly preview: ReturnType<typeof useHomeProjectPreview>;
  readonly className?: string;
})
{
  const { t } = useTranslation();
  const hasThumbnail = preview !== null;
  let thumbnailContent = <FileText aria-hidden="true" className="size-8" />;

  if (preview !== null) {
    thumbnailContent = <img alt="" className="size-full object-contain" data-testid="home-project-preview" draggable={false} src={preview.url} />;
  }

  return (
    <div
      aria-label={hasThumbnail ? t("home:thumbnail") : t("home:thumbnailPlaceholder")}
      className={cn(
        "grid place-items-center overflow-hidden bg-muted text-muted-foreground transition-transform duration-150 ease-out group-hover:scale-[1.04]",
        !hasThumbnail && "bg-thumbnail-placeholder text-thumbnail-placeholder-foreground",
        preview?.transparent === true && "nosvg-checkerboard",
        className,
      )}
      data-thumbnail-state={hasThumbnail ? "ready" : "placeholder"}
    >
      {thumbnailContent}
    </div>
  );
}

function CardActionButton({
  label,
  icon: Icon,
  onClick,
  disabled = false,
}: {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly onClick: () => void;
  readonly disabled?: boolean;
})
{
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={label}
          className="size-7"
          disabled={disabled}
          onClick={onClick}
          size="icon"
          type="button"
          variant="secondary"
        >
          <Icon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function DocumentCard({
  card,
  onOpen,
  onReveal,
  onLocate,
  onRemove,
  opening,
  revealing,
  busy,
  previewService,
}: {
  readonly card: HomeProjectCard;
  readonly onOpen: (card: HomeProjectCard) => void;
  readonly onReveal: (card: HomeProjectCard) => void;
  readonly onLocate: (card: HomeProjectCard) => void;
  readonly onRemove: (card: HomeProjectCard) => void;
  readonly opening: boolean;
  readonly revealing: boolean;
  readonly busy: boolean;
  readonly previewService: HomeProjectPreviewService;
})
{
  const { t, i18n } = useTranslation();
  const { document } = card;
  const unavailable = document.isMissing;
  const { title, fileName, lastEditedAt } = document;
  const name = title !== "" ? title : fileName;
  const preview = useHomeProjectPreview(previewService, document);

  const dateText = (() => {
    if (lastEditedAt === null) {
      return t("home:notEdited");
    }

    const label = HomeDateLabel.format(lastEditedAt, i18n.resolvedLanguage ?? "en");

    return label === null ? t("home:dateUnavailable") : t("home:lastEdited", { date: label });
  })();

  let locateAction: ReactNode = (
    <CardActionButton
      disabled={busy || revealing}
      icon={FolderSearch}
      label={t(RevealLabel.key())}
      onClick={() => onReveal(card)}
    />
  );

  if (unavailable) {
    locateAction = (
      <CardActionButton
        icon={LocateFixed}
        label={t("home:locate")}
        disabled={busy}
        onClick={() => onLocate(card)}
      />
    );
  }

  return (
    <Card
      className="group relative aspect-[4/3] gap-0 overflow-hidden rounded-xl p-0 shadow-sm transition-[translate,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-lg"
      data-testid="home-document-card"
      data-project-source={card.kind}
      data-unavailable={unavailable ? "true" : "false"}
    >
      <Thumbnail preview={preview} className="absolute inset-0 size-full" />
      <button
        aria-label={`${t("home:open")}: ${name}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        disabled={busy || opening}
        onClick={() => (unavailable ? onLocate(card) : onOpen(card))}
        type="button"
      />
      <span
        className="pointer-events-none absolute left-2 top-2 z-30 inline-flex h-7 max-w-[calc(100%-5.5rem)] items-center truncate rounded-md bg-secondary px-2 text-xs font-medium text-secondary-foreground shadow-xs"
        data-testid="home-card-edited"
        title={dateText}
      >
        <span className="truncate">{dateText}</span>
      </span>
      <div className="absolute right-2 top-2 z-30 flex gap-1">
        {locateAction}
        <CardActionButton disabled={busy} icon={X} label={t("home:remove")} onClick={() => onRemove(card)} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-3 pb-2 pt-12">
        <p className="truncate text-sm font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.45)]" title={fileName}>
          {name}
        </p>
        {unavailable && (
          <p className="flex items-center gap-1 text-[0.7rem] font-semibold text-white/90 [text-shadow:0_1px_2px_rgb(0_0_0/0.45)]">
            <FileQuestion aria-hidden="true" className="size-3" />
            {t("home:unavailable")}
          </p>
        )}
      </div>
    </Card>
  );
}

export function RemoveProjectDialog({
  card,
  onCancel,
  onConfirm,
}: {
  readonly card: HomeProjectCard;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
})
{
  const { t } = useTranslation();
  const name = card.document.title || card.document.fileName;

  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("home:removeConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("home:removeConfirmDetail", { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("home:cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t("home:removeConfirm")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EmptyState({
  title,
  detail,
  action,
}: {
  readonly title: string;
  readonly detail: string;
  readonly action?: ReactNode;
})
{
  return (
    <Empty className="min-h-0 flex-none border-dashed p-4 md:p-5">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{detail}</EmptyDescription>
      </EmptyHeader>
      {action !== undefined && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export function NewProjectDialog({
  name,
  onNameChange,
  onSubmit,
  onCancel,
}: {
  readonly name: string;
  readonly onNameChange: (name: string) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onCancel: () => void;
})
{
  const { t } = useTranslation();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <DialogContent className="max-w-md">
        <form className="flex flex-col gap-4" data-testid="new-project-form" onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t("home:newProject")}</DialogTitle>
            <DialogDescription>{t("home:projectCreateDetail")}</DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="new-project-name">{t("home:projectName")}</FieldLabel>
              <Input
                autoFocus
                data-testid="new-project-name"
                id="new-project-name"
                onChange={(event) => onNameChange(event.target.value)}
                placeholder={t("home:projectNamePlaceholder")}
                required
                value={name}
              />
            </Field>
          </FieldGroup>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onCancel}>
              {t("home:cancel")}
            </Button>
            <Button data-testid="create-project" type="submit">
              <FolderPlus aria-hidden="true" data-icon="inline-start" />
              {t("home:createProject")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
