import { useTranslation } from "react-i18next";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { Dialog, DialogContent, DialogTitle } from "@/Views/Components/Ui/dialog";
import { AttachmentPreview } from "../../Models/Chat/AttachmentPreview";

export function ImageLightbox({
  attachment,
  onClose,
}: {
  readonly attachment: ChatAttachmentRef | null;
  readonly onClose: () => void;
})
{
  const { t } = useTranslation("editor");
  const previewUrl = attachment === null ? null : AttachmentPreview.urlFor(attachment);

  if (attachment === null || previewUrl === null) {
    return null;
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-4xl p-3">
        <DialogTitle className="sr-only">{t("chat.imagePreview")}</DialogTitle>
        <div className="flex max-h-[84vh] flex-col items-center gap-2">
          <img src={previewUrl} alt={attachment.name} className="max-h-[76vh] max-w-full object-contain" />
          <p className="max-w-full truncate text-xs text-muted-foreground">{attachment.name}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
