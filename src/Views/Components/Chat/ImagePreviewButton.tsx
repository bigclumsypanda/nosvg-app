import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { cn } from "@/Views/Lib/Cn/cn";
import { AttachmentPreview } from "../../Models/Chat/AttachmentPreview";

export function ImagePreviewButton({
  attachment,
  onOpen,
  size,
}: {
  readonly attachment: ChatAttachmentRef;
  readonly onOpen: (attachment: ChatAttachmentRef) => void;
  readonly size: "small" | "large";
})
{
  const { t } = useTranslation("editor");
  const previewUrl = AttachmentPreview.urlFor(attachment);

  if (previewUrl === null) {
    return <TriangleAlert aria-hidden="true" className="h-4 w-4 text-destructive" />;
  }

  return (
    <button
      type="button"
      aria-label={t("chat.openImage", { name: attachment.name })}
      title={t("chat.openImage", { name: attachment.name })}
      onClick={() => onOpen(attachment)}
      className="shrink-0 rounded focus-visible:ring-2 focus-visible:ring-ring"
    >
      <img
        src={previewUrl}
        alt={attachment.name}
        className={cn("rounded-lg border object-cover", size === "small" ? "h-8 w-8" : "h-28 w-40")}
      />
    </button>
  );
}
