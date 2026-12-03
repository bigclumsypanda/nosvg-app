import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";
import type { ProjectReferenceSummary } from "@/Application/Projects/References/Interfaces/ProjectReferenceSummary";
import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { useObjectUrl } from "@/Views/Hooks/Projects/useObjectUrl";
import { cn } from "@/Views/Lib/Cn/cn";
import { ByteSizeFormatter } from "@/Views/Translations";

interface ReferenceListItemProps
{
  readonly reference: ProjectReferenceSummary;
  readonly image: ProjectReferenceImage | null;
  readonly muted: boolean;
  readonly actions: ReactNode;
  readonly onPreview: (url: string) => void;
}

export function ReferenceListItem({ reference, image, muted, actions, onPreview }: ReferenceListItemProps)
{
  const { t, i18n } = useTranslation();
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;
  const url = useObjectUrl(image?.bytes ?? null, reference.mediaType);

  return (
    <li className="flex min-w-0 items-start gap-2.5 border-t py-2.5 first:border-t-0" data-testid={`reference-row-${reference.id}`}>
      <button
        aria-label={t("project:references.view", { name: reference.name })}
        className="size-14 shrink-0 overflow-hidden rounded-md border bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:12px_12px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        disabled={url === null}
        type="button"
        onClick={() => url !== null && onPreview(url)}
      >
        {url !== null && <img alt="" className="size-full object-contain" src={url} />}
      </button>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", muted && "opacity-60")}>
        <span className="truncate text-xs font-medium">{reference.name}</span>
        <span className="line-clamp-2 text-[11px] text-muted-foreground">
          {reference.description.length > 0 ? reference.description : t("project:references.noDescription")}
        </span>
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {t("project:references.imageInfo", { width: reference.width, height: reference.height, size: ByteSizeFormatter.format(reference.byteSize, language) })}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
    </li>
  );
}
