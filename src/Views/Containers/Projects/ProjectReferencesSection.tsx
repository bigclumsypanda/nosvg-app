import { ArrowDown, ArrowUp, Images, Pencil, Plus } from "lucide-react";
import { type ClipboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import { PROJECT_REFERENCE_LIMITS } from "@/Application/Projects/References/Config/ProjectReferenceLimits";
import { ProjectReferenceError } from "@/Application/Projects/References/Errors/ProjectReferenceError";
import type { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";
import type { ProjectReferenceMoveDirection } from "@/Application/Projects/References/Types/ProjectReferenceMoveDirection";
import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { PageSection } from "@/Views/Components/App/PageSection";
import { ConfirmDeleteButton } from "@/Views/Components/Editor/ConfirmDeleteButton";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Dialog, DialogContent, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Switch } from "@/Views/Components/Ui/switch";
import { ByteSizeFormatter } from "@/Views/Translations";

import { ReferenceEditor } from "../../Components/Projects/References/ReferenceEditor";
import { ReferenceListItem } from "../../Components/Projects/References/ReferenceListItem";
import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";
import { ReferenceClipboardReader } from "../../Models/Projects/References/ReferenceClipboardReader";
import { ReferenceImageNormalizer } from "../../Models/Projects/References/ReferenceImageNormalizer";
import { ReferencePasteTarget } from "../../Models/Projects/References/ReferencePasteTarget";
import type { ReferenceDraftState } from "../../Models/Projects/Types/ReferenceDraftState";

interface ProjectReferencesSectionProps
{
  readonly service: ProjectReferenceLibraryService;
  readonly revision: unknown;
  readonly readClipboardImage?: () => Promise<ClipboardImage | null>;
  readonly onNotice: (message: string | null) => void;
  readonly onError: (message: string | null) => void;
}

interface ReferencePreview
{
  readonly name: string;
  readonly url: string;
}

export function ProjectReferencesSection({ service, revision, readClipboardImage, onNotice, onError }: ProjectReferencesSectionProps)
{
  const { t, i18n } = useTranslation();
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;

  const library = useMemo(() => {
    void revision;

    return service.state();
  }, [revision, service]);

  const [draft, setDraft] = useState<ReferenceDraftState | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ReferencePreview | null>(null);

  const issues = useMemo(() => {
    if (draft === null) {
      return [];
    }

    return service.validate({ name: draft.name, description: draft.description, image: draft.image }, draft.editingId);
  }, [draft, service]);

  const run = (action: () => void, failureKey: string): boolean => {
    try {
      action();
      onError(null);

      return true;
    } catch (error) {
      onError(error instanceof ProjectReferenceError ? null : t(failureKey));

      return false;
    }
  };

  const startCreate = (): void => {
    setDraft({ editingId: null, name: "", description: "", image: null, currentImage: null });
    setImageError(null);
  };

  const startEdit = (id: string): void => {
    const current = library.items.find((item) => item.id === id);

    if (current === undefined) {
      return;
    }

    setDraft({ editingId: id, name: current.name, description: current.description, image: null, currentImage: service.image(id) });
    setImageError(null);
  };

  const acceptImage = async (blob: Blob | null): Promise<void> => {
    if (blob === null) {
      setImageError(t("project:references.clipboardEmpty"));

      return;
    }

    setProcessing(true);
    setImageError(null);

    try {
      const image = await ReferenceImageNormalizer.normalize(blob);
      setDraft((current) => (current === null ? current : { ...current, image }));
    } catch (error) {
      console.warn("[nosvg] reference image could not be processed", error);
      setImageError(t("project:references.issues.image_decode"));
    } finally {
      setProcessing(false);
    }
  };

  const pasteFromClipboard = async (): Promise<void> => {
    await acceptImage(await ReferenceClipboardReader.read(readClipboardImage));
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>): void => {
    const blob = ReferenceClipboardReader.fromPasteEvent(event.clipboardData);

    if (blob !== null) {
      event.preventDefault();
      void acceptImage(blob);

      return;
    }

    const carriesFiles = event.clipboardData.files.length > 0 || [...event.clipboardData.items].some((item) => item.kind === "file");
    const carriesText = event.clipboardData.getData("text/plain").length > 0;

    if (carriesFiles || carriesText) {
      return;
    }

    event.preventDefault();
    void pasteFromClipboard();
  };

  const pasteRef = useRef(pasteFromClipboard);
  pasteRef.current = pasteFromClipboard;
  const editing = draft !== null;

  useEffect(() => {
    if (!editing) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (!ReferencePasteTarget.claims(event)) {
        return;
      }

      event.preventDefault();
      void pasteRef.current();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

  const save = (): void => {
    if (draft === null) {
      return;
    }

    setSaving(true);
    const payload = { name: draft.name, description: draft.description, image: draft.image };

    const saved = run(() => {
      if (draft.editingId === null) {
        service.create(payload);
      } else {
        service.update(draft.editingId, payload);
      }
    }, "project:references.saveFailed");

    setSaving(false);

    if (saved) {
      setDraft(null);
      onNotice(t("project:references.saved"));
    }
  };

  const move = (id: string, direction: ProjectReferenceMoveDirection): void => {
    run(() => service.move(id, direction), "project:references.saveFailed");
  };

  const remove = (id: string, name: string): void => {
    if (run(() => service.remove(id), "project:references.saveFailed")) {
      onNotice(t("project:references.deleted", { name }));
    }
  };

  return (
    <PageSection
      icon={Images}
      description={t("project:references.description")}
      testId="project-references-section"
      title={t("project:references.title")}
      actions={
        <>
          <InspectorIconButton disabled={draft !== null} label={t("project:references.add")} onClick={startCreate}>
            <Plus aria-hidden="true" />
          </InspectorIconButton>
          <Switch
            aria-label={t("project:references.toggle")}
            checked={library.enabled}
            className={ENABLED_SWITCH_TONE}
            size="sm"
            onCheckedChange={(enabled) => void run(() => service.setEnabled(enabled), "project:references.saveFailed")}
          />
        </>
      }
    >
      <p className="text-[11px] text-muted-foreground">
        {library.enabled ? t("project:references.enabledHint") : t("project:references.disabledHint")}
      </p>

      {draft !== null && (
        <div onPaste={handlePaste}>
          <ReferenceEditor
            draft={draft}
            imageError={imageError}
            issues={issues}
            processing={processing}
            saving={saving}
            onCancel={() => setDraft(null)}
            onChange={setDraft}
            onImageFile={(file) => void acceptImage(file)}
            onPasteRequest={() => void pasteFromClipboard()}
            onSave={save}
          />
        </div>
      )}

      <ul className="flex flex-col" data-testid="reference-list">
        {library.items.map((item, index) => (
          <ReferenceListItem
            key={item.id}
            image={service.image(item.id)}
            muted={!library.enabled}
            reference={item}
            onPreview={(url) => setPreview({ name: item.name, url })}
            actions={
              <>
                <InspectorIconButton disabled={saving || index === 0} label={t("project:references.moveUp")} onClick={() => move(item.id, "up")}>
                  <ArrowUp aria-hidden="true" />
                </InspectorIconButton>
                <InspectorIconButton disabled={saving || index === library.items.length - 1} label={t("project:references.moveDown")} onClick={() => move(item.id, "down")}>
                  <ArrowDown aria-hidden="true" />
                </InspectorIconButton>
                <InspectorIconButton disabled={saving || draft !== null} label={t("project:references.edit")} onClick={() => startEdit(item.id)}>
                  <Pencil aria-hidden="true" />
                </InspectorIconButton>
                <ConfirmDeleteButton
                  confirmLabel={t("project:references.confirmDelete")}
                  disabled={saving}
                  label={t("project:references.delete")}
                  onConfirm={() => remove(item.id, item.name)}
                />
              </>
            }
          />
        ))}
      </ul>

      {library.items.length === 0 && draft === null && <p className="text-xs text-muted-foreground">{t("project:references.empty")}</p>}

      {library.items.length > 0 && (
        <p className="text-[11px] tabular-nums text-muted-foreground" data-testid="reference-usage">
          {t("project:references.usage", {
            count: library.items.length,
            max: PROJECT_REFERENCE_LIMITS.maxCount,
            size: ByteSizeFormatter.format(library.totalBytes, language),
            maxSize: ByteSizeFormatter.format(PROJECT_REFERENCE_LIMITS.maxTotalBytes, language),
          })}
        </p>
      )}

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-[min(90vw,64rem)] sm:max-w-[min(90vw,64rem)]">
          <DialogTitle>{preview?.name}</DialogTitle>
          {preview !== null && <img alt={preview.name} className="max-h-[75dvh] w-full object-contain" src={preview.url} />}
        </DialogContent>
      </Dialog>
    </PageSection>
  );
}
