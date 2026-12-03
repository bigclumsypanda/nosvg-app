import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import { BrowserPictureTranscoder } from "@/Application/Projects/Files/Models/BrowserPictureTranscoder";
import { ProjectImageDownloader } from "@/Application/Projects/Files/Models/ProjectImageDownloader";
import { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import { WorkspaceFileSendSink } from "@/Application/Projects/Files/Models/WorkspaceFileSendSink";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { BrowserPictureMagnifier } from "@/Views/Lib/Raster/BrowserPictureMagnifier";
import { BrowserPictureScaler } from "@/Views/Lib/Raster/BrowserPictureScaler";
import { BrowserWorkspaceFileMedia } from "@/Views/Models/Files/BrowserWorkspaceFileMedia";
import { FILE_TILE_PICTURE_MAX_SIDE } from "@/Views/Models/Files/Config/FileTilePictureConfig";
import { WorkspaceFileMentions } from "@/Views/Models/Files/WorkspaceFileMentions";
import { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { WorkspaceFilesController } from "./Interfaces/WorkspaceFilesController";
import { useFilesPagePreference } from "./useFilesPagePreference";

export function useWorkspaceFiles(accessor: ProjectFileAccessor | null, bridge: NativeBridge): WorkspaceFilesController
{
  const { t } = useTranslation("editor");
  const { notify } = useNotifications();
  const media = useMemo(() => new BrowserWorkspaceFileMedia(), []);
  const magnifier = useMemo(() => new BrowserPictureMagnifier(), []);
  const reader = useMemo(() => new WorkspaceFileReader(bridge, { vectors: media, magnifier }), [bridge, magnifier, media]);
  const ingest = useMemo(() => SvgIngestServiceFactory.create(bridge), [bridge]);
  const thumbnailsRef = useRef<WorkspaceFileThumbnailCache | null>(null);
  const service = useMemo(() => accessor === null ? null : new WorkspaceFileService(accessor, bridge, (sha256s) => thumbnailsRef.current?.restored(sha256s)), [accessor, bridge]);
  const transcoder = useMemo(() => new BrowserPictureTranscoder(), []);
  const filesPage = useFilesPagePreference();
  const keepsAttachments = filesPage.current;

  const downloader = useMemo(() => service === null ? null : new ProjectImageDownloader({ download: (url, signal) => bridge.downloadPicture(url, signal), service, transcoder }), [
    bridge,
    service,
    transcoder,
  ]);

  const serviceRef = useRef(service);
  serviceRef.current = service;
  const insert = useRef<((parts: readonly ComposerDraftPart[]) => void) | null>(null);
  const pending = useRef<readonly ComposerDraftPart[] | null>(null);

  const read = useCallback((file: WorkspaceFile, part: number) => reader.read(file, part), [reader]);

  const thumbnails = useMemo(() => {
    if (accessor === null) {
      return null;
    }

    const cache: WorkspaceFileThumbnailCache = new WorkspaceFileThumbnailCache(async (file) => {
      if (WorkspaceFiles.isVector(file)) {
        const reading = await reader.read(file, 1);

        if (reading.kind !== "vector") {
          return null;
        }

        const url = `data:${reading.mediaType};base64,${reading.dataBase64}`;

        return { url, tile: url };
      }

      const bytes = await bridge.readWorkspaceFile(file.sha256);

      if (!WorkspaceFiles.isImage(file)) {
        return null;
      }

      const picture = new Blob([bytes.slice()], { type: file.mediaType });
      const url = cache.track(URL.createObjectURL(picture));
      const small = await BrowserPictureScaler.fit(picture, FILE_TILE_PICTURE_MAX_SIDE);

      return { url, tile: small === picture ? url : cache.track(URL.createObjectURL(small)) };
    });

    return cache;
  }, [accessor, bridge, reader]);

  thumbnailsRef.current = thumbnails;

  useEffect(() => () => thumbnails?.dispose(), [thumbnails]);

  const addDropped = useMemo(() => {
    if (service === null) {
      return null;
    }

    return async (paths: readonly string[]): Promise<void> => {
      const result = await service.addDropped(paths);

      if (result.rejected.length > 0) {
        notify(t("files.rejected", { reasons: result.rejected.join("; ") }), { tone: "error" });
      }
    };
  }, [notify, service, t]);

  const sink = useCallback((): WorkspaceFileSink | null => {
    const live = serviceRef.current;

    if (live === null || !keepsAttachments.current.chatAttachmentsInFiles) {
      return null;
    }

    return new WorkspaceFileSendSink(live, (reasons) => notify(t("files.notSent", { reasons: reasons.join("; ") }), { tone: "error" }));
  }, [keepsAttachments, notify, t]);

  const toolDependencies = useCallback((): ProjectFileToolDependencies | null => {
    if (accessor === null || downloader === null) {
      return null;
    }

    return {
      files: () => accessor.get().files,
      reader,
      magnifier,
      readBytes: (file) => bridge.readWorkspaceFile(file.sha256),
      placeable: media,
      ingest,
      saveImageFromUrl: (url, name, call) => downloader.save(url, name, call),
    };
  }, [accessor, bridge, downloader, ingest, magnifier, media, reader]);

  const registerComposerDraft = useCallback((next: ((parts: readonly ComposerDraftPart[]) => void) | null): void => {
    insert.current = next;
    const waiting = pending.current;

    if (next !== null && waiting !== null) {
      pending.current = null;
      next(waiting);
    }
  }, []);

  const draft = useCallback((parts: readonly ComposerDraftPart[]): void => {
    if (insert.current === null) {
      pending.current = parts;

      return;
    }

    insert.current(parts);
  }, []);

  const mention = useCallback((file: WorkspaceFile): void => draft([WorkspaceFileMentions.item(file)]), [draft]);

  const pagePreference = filesPage.value;
  const changePagePreference = filesPage.change;

  return useMemo(() => ({
    service,
    transcoder,
    read,
    thumbnails,
    addDropped,
    sink,
    toolDependencies,
    registerComposerDraft,
    mention,
    draft,
    pagePreference,
    changePagePreference,
  }), [
    addDropped,
    changePagePreference,
    draft,
    mention,
    pagePreference,
    read,
    registerComposerDraft,
    service,
    sink,
    thumbnails,
    toolDependencies,
    transcoder,
  ]);
}
