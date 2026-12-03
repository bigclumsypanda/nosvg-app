import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import type { LegalDocumentKind } from "@/Views/Models/Legal/LegalDocuments";
import { loadLegalDocumentText } from "@/Views/Models/Legal/LegalDocuments";

export function LegalDocumentDialog({
  kind,
  title,
  onClose,
}: {
  readonly kind: LegalDocumentKind;
  readonly title: string;
  readonly onClose: () => void;
})
{
  const { t } = useTranslation("app");
  const [text, setText] = useState<string | null>(null);
  const isLoading = text === null;

  let content = (
    <pre className="max-h-[60vh] overflow-auto rounded-md border bg-muted/40 p-4 text-xs leading-relaxed whitespace-pre-wrap">
      {text}
    </pre>
  );

  if (isLoading) {
    content = (
      <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
        {t("legal.loading")}
      </p>
    );
  }

  useEffect(() => {
    let cancelled = false;
    setText(null);

    void loadLegalDocumentText(kind).then((loaded) => {
      if (!cancelled) {
        setText(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [kind]);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-2xl" data-testid="legal-document-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
