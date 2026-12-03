import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import type { ChatToolReferencePreview } from "@/Application/Chat/Interfaces/ChatToolReferencePreview";
import { Image } from "@/Views/Components/Vendor/AssistantUi/image";

import { ChatReferenceImageContext } from "../../Models/Chat/References/ChatReferenceImageContext";

export function ReferenceToolPreview({ preview }: { readonly preview: ChatToolReferencePreview })
{
  const { t } = useTranslation("editor");
  const resolve = useContext(ChatReferenceImageContext);
  const image = resolve?.(preview.referenceId) ?? null;
  const source = useMemo(() => image === null ? null : `data:${image.mediaType};base64,${DocumentReadEncoding.encodeBase64(image.bytes)}`, [image]);
  const alt = t("chat.referencePreviewAlt", { name: preview.name });

  if (source === null || image === null) {
    return (
      <p className="text-[0.7rem] text-muted-foreground" data-testid="tool-reference-preview">
        {t("chat.referencePreviewMissing", { name: preview.name })}
      </p>
    );
  }

  return (
    <figure className="max-w-48" data-testid="tool-reference-preview">
      <Image.Root size="full" variant="muted">
        <Image.Zoom alt={alt} src={source}>
          <Image.Preview alt={alt} className="max-h-40" src={source} />
        </Image.Zoom>
      </Image.Root>
      <figcaption className="mt-1 text-[0.7rem] text-muted-foreground">
        {t("chat.referencePreviewCaption", { name: preview.name, width: image.width, height: image.height })}
      </figcaption>
    </figure>
  );
}
