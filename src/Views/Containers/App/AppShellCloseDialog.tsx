import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";

export function AppShellCloseDialog({
  onSave,
  onDiscard,
  onCancel,
}: {
  readonly onSave: () => void;
  readonly onDiscard: () => void;
  readonly onCancel: () => void;
})
{
  const { t } = useTranslation("editor");

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("closeDialog.title")}</DialogTitle>
          <DialogDescription>{t("closeDialog.description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" type="button" onClick={onCancel}>
            {t("closeDialog.cancel")}
          </Button>
          <Button variant="outline" type="button" onClick={onDiscard}>
            {t("closeDialog.discard")}
          </Button>
          <Button type="button" onClick={onSave}>
            {t("closeDialog.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
