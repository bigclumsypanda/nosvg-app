import { FileCode, FileText, ImageIcon, TriangleAlert } from "lucide-react";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { cn } from "@/Views/Lib/Cn/cn";
import { ByteSizeLabel } from "@/Views/Models/Files/ByteSizeLabel";
import type { WorkspaceFileTileProps } from "@/Views/Models/Files/Interfaces/WorkspaceFileTileProps";
import { WorkspaceFileKinds } from "@/Views/Models/Files/WorkspaceFileKinds";

export const WorkspaceFileTile = memo(function WorkspaceFileTile({ file, thumbnail, selected, onSelect, onOpen }: WorkspaceFileTileProps) {
  const { t } = useTranslation("editor");
  const pictured = WorkspaceFiles.isImage(file) || WorkspaceFiles.isVector(file);
  const extension = (WorkspaceFiles.extension(file.name) ?? WorkspaceFiles.typeOf(file)?.extension ?? "").toUpperCase();
  const kind = t(WorkspaceFileKinds.key(file));
  const missing = thumbnail?.missing === true;
  let preview = <FileText aria-hidden="true" className="size-9 text-muted-foreground" strokeWidth={1.5} />;

  if (missing) {
    preview = <TriangleAlert aria-hidden="true" className="size-7 text-destructive" />;
  } else if (pictured && thumbnail?.tile != null) {
    preview = <img alt="" className="size-full object-contain" decoding="async" draggable={false} src={thumbnail.tile} />;
  } else if (WorkspaceFiles.isVector(file)) {
    preview = <FileCode aria-hidden="true" className="size-8 text-muted-foreground/60" strokeWidth={1.5} />;
  } else if (pictured) {
    preview = <ImageIcon aria-hidden="true" className="size-8 text-muted-foreground/60" strokeWidth={1.5} />;
  }

  return (
    <button
      aria-label={t("files.tile", { name: file.name, kind, size: ByteSizeLabel.format(file.sizeBytes) })}
      aria-selected={selected}
      className={cn(
        "group flex min-w-0 flex-col items-center gap-1.5 rounded-lg p-1.5 text-center outline-none transition-colors select-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "bg-accent hover:bg-accent",
      )}
      data-file-id={file.id}
      data-testid={`workspace-file-${file.id}`}
      role="option"
      title={missing ? t("files.missing") : file.name}
      type="button"
      onClick={(event) => {
        // WebKit does not focus a clicked button; the grid's keys (Enter, F2, Delete, arrows) need it.
        event.currentTarget.focus();
        onSelect(file, { toggle: event.ctrlKey || event.metaKey, range: event.shiftKey });
      }}
      onDoubleClick={() => onOpen(file)}
    >
      <span className={cn("relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border bg-muted/40", selected && "border-primary/50")}>
        {preview}
        {extension !== "" && (
          <span className="absolute right-1 bottom-1 rounded-sm bg-background/90 px-1 text-[9px] leading-4 font-semibold tracking-wide text-muted-foreground shadow-xs">{extension}</span>
        )}
      </span>
      <span className="line-clamp-2 w-full text-xs leading-tight break-words">{file.name}</span>
    </button>
  );
});
