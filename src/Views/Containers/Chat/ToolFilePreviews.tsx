import { FileText } from "lucide-react";
import { useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { Button } from "@/Views/Components/Ui/button";
import { Image } from "@/Views/Components/Vendor/AssistantUi/image";

import { TOOL_FILE_PREVIEW_CONFIG } from "../../Models/Chat/Config/ToolFilePreviewConfig";
import { ChatFilePicturesContext } from "../../Models/Chat/Files/ChatFilePicturesContext";

const NO_PICTURES: ReadonlyMap<string, { readonly url: string | null; readonly missing: boolean }> = new Map();

export function ToolFilePreviews({ files }: { readonly files: readonly ChatToolFile[] })
{
  const { t } = useTranslation("editor");
  const source = useContext(ChatFilePicturesContext);
  const [showAll, setShowAll] = useState(false);
  const shown = useMemo(() => showAll ? files : files.slice(0, TOOL_FILE_PREVIEW_CONFIG.initiallyShown), [files, showAll]);
  const hidden = files.length - shown.length;
  const held = useMemo(() => shown.map((entry) => ({ entry, file: source?.files.find((file) => file.id === entry.id) ?? null })), [shown, source]);
  const subscribe = useCallback((listener: () => void) => source?.pictures.subscribe(listener) ?? (() => undefined), [source]);
  const pictures = useSyncExternalStore(subscribe, () => source?.pictures.get() ?? NO_PICTURES);

  useEffect(() => {
    source?.pictures.request(held.flatMap(({ file }) => file === null ? [] : [file]));
  }, [held, source]);

  return (
    <ul className="flex flex-wrap items-end gap-2" data-testid="tool-file-previews">
      {held.map(({ entry, file }) => (
        <li key={entry.id} className="max-w-48">
          <ToolFilePreview file={file} url={file === null ? null : pictures.get(file.sha256)?.url ?? null} missingLabel={t("chat.toolFileMissing", { name: entry.name })} />
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <Button size="sm" type="button" variant="outline" onClick={() => setShowAll(true)}>
            {t("chat.toolFilesShowAll", { count: files.length })}
          </Button>
        </li>
      )}
    </ul>
  );
}

function ToolFilePreview({ file, url, missingLabel }: { readonly file: WorkspaceFile | null; readonly url: string | null; readonly missingLabel: string })
{
  if (file !== null && url !== null) {
    return (
      <figure>
        <Image.Root size="full" variant="muted">
          <Image.Zoom alt={file.name} src={url}>
            <Image.Preview alt={file.name} className="max-h-40" src={url} />
          </Image.Zoom>
        </Image.Root>
        <figcaption className="mt-1 truncate text-[0.7rem] text-muted-foreground" title={file.name}>{file.name}</figcaption>
      </figure>
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-[0.7rem] text-muted-foreground">
      <FileText aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">{file === null ? missingLabel : file.name}</span>
    </span>
  );
}
