import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Field, FieldError, FieldLabel } from "@/Views/Components/Ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/Views/Components/Ui/input-group";
import type { WorkspaceFileRenameDialogProps } from "@/Views/Models/Files/Interfaces/WorkspaceFileRenameDialogProps";

export function WorkspaceFileRenameDialog({ file, onClose, onRename }: WorkspaceFileRenameDialogProps)
{
  const { t } = useTranslation("editor");
  const [shown, setShown] = useState(file);
  const [stem, setStem] = useState(WorkspaceFiles.stem(file?.name ?? ""));
  const [error, setError] = useState<string | null>(null);
  const suffix = file === null ? "" : file.name.slice(WorkspaceFiles.stem(file.name).length);

  if (file !== shown) {
    setShown(file);
    setStem(WorkspaceFiles.stem(file?.name ?? ""));
    setError(null);
  }

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    if (file === null) {
      return;
    }

    const problem = onRename(file.id, `${stem.trim()}${suffix}`);

    if (problem === null) {
      onClose();

      return;
    }

    setError(problem);
  };

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" data-testid="workspace-file-rename-dialog">
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("files.renameTitle")}</DialogTitle>
            <DialogDescription>{t("files.renameDescription")}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="workspace-file-name-input">{t("files.renameLabel")}</FieldLabel>
            <InputGroup>
              <InputGroupInput
                aria-invalid={error !== null}
                data-testid="workspace-file-name-input"
                id="workspace-file-name-input"
                maxLength={128}
                value={stem}
                onChange={(event) => setStem(event.target.value)}
              />
              {suffix !== "" && <InputGroupAddon align="inline-end">{suffix}</InputGroupAddon>}
            </InputGroup>
            {error !== null && <FieldError data-testid="workspace-file-name-error">{error}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("files.cancel")}
            </Button>
            <Button data-testid="workspace-file-rename-save" type="submit">
              {t("files.renameAction")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
