import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import { TraceDialogImport } from "@/Application/Agents/Vectorization/Models/TraceDialogImport";
import { TracePreviewRuns } from "@/Application/Agents/Vectorization/Models/TracePreviewRuns";
import type { TraceSourceResolution } from "@/Application/Agents/Vectorization/Types/TraceSourceResolution";

import { VECTORIZE_DIALOG_CONFIG } from "../../Models/Vectorize/Config/VectorizeDialogConfig";
import type { VectorizeDialogProps } from "../../Models/Vectorize/Interfaces/VectorizeDialogProps";
import { VectorizePreviewMedia } from "../../Models/Vectorize/VectorizePreviewMedia";
import type { VectorizePreviewController } from "./Interfaces/VectorizePreviewController";
import type { VectorizePreviewResult } from "./Interfaces/VectorizePreviewResult";

export function useVectorizePreview({ target, vectorizer, activeFrameId }: Pick<VectorizeDialogProps, "target" | "vectorizer" | "activeFrameId">): VectorizePreviewController
{
  const [settings, setSettings] = useState<TraceDialogSettings>(VECTORIZE_DIALOG_CONFIG.defaults);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [result, setResult] = useState<VectorizePreviewResult | null>(null);
  const [tracing, setTracing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scope = useMemo(() => (target === null ? null : vectorizer()), [target, vectorizer]);
  const context = scope?.context ?? null;
  const resolution = useMemo(() => (context === null || target === null ? null : VectorizePreviewMedia.resolve(context, target)), [context, target]);
  const source: Extract<TraceSourceResolution, { ok: true }> | null = resolution?.ok === true ? resolution : null;
  const runs = useMemo(() => (context === null ? null : new TracePreviewRuns(context.engine)), [context]);
  const aborts = useRef<AbortController | null>(null);

  useEffect(() => () => runs?.cancel(), [runs]);

  useEffect(() => {
    const controller = new AbortController();

    aborts.current = controller;

    return () => controller.abort();
  }, [scope]);

  useEffect(() => {
    const url = result?.url;

    return () => {
      if (url !== undefined) {
        URL.revokeObjectURL(url);
      }
    };
  }, [result?.url]);

  useEffect(() => {
    setSettings(VECTORIZE_DIALOG_CONFIG.defaults);
    setResult(null);
    setError(resolution?.ok === false ? resolution.error : null);
  }, [resolution]);

  useEffect(() => {
    if (context === null || target === null || source === null) {
      setSourceUrl(null);

      return;
    }

    return VectorizePreviewMedia.showSource(context, target, source, setSourceUrl);
  }, [context, source, target]);

  useEffect(() => {
    if (context === null || runs === null || source === null) {
      return;
    }

    let live = true;

    setTracing(true);

    const timer = window.setTimeout(() => {
      void runs.run(source.source, settings).then(async (next) => {
        if (next === null || !live) {
          return;
        }

        const url = await VectorizePreviewMedia.render(context, next);

        if (!live) {
          URL.revokeObjectURL(url);

          return;
        }

        setResult({ preview: next, url, settings });
        setError(null);
        setTracing(false);
      }).catch((reason: unknown) => {
        if (live) {
          setResult(null);
          setError(reason instanceof Error ? reason.message : String(reason));
          setTracing(false);
        }
      });
    }, VECTORIZE_DIALOG_CONFIG.debounceMs);

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [context, runs, settings, source]);

  const change = useCallback((next: Partial<TraceDialogSettings>): void => setSettings((current) => ({ ...current, ...next })), []);
  const current = result !== null && result.settings === settings && error === null && !tracing ? result : null;

  const importLayers = useCallback(async (): Promise<string | null> => {
    const frameId = source?.origin?.frameId ?? activeFrameId;

    const signal = aborts.current?.signal;

    if (scope === null || source === null || current === null || frameId === null || signal === undefined) {
      return null;
    }

    setImporting(true);

    try {
      const outcome = await TraceDialogImport.run(scope, { source, trace: current.preview.trace, frameId, transparent: current.settings.transparent }, signal);

      if (!outcome.ok) {
        setError(outcome.error);

        return null;
      }

      return frameId;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));

      return null;
    } finally {
      setImporting(false);
    }
  }, [activeFrameId, current, scope, source]);

  const prewarm = useCallback((): void => {
    if (context !== null && source !== null) {
      void context.engine.analyzeVectorization({ source: source.source }).catch(() => undefined);
    }
  }, [context, source]);

  return {
    settings,
    change,
    sourceUrl,
    preview: result?.preview ?? null,
    previewUrl: result?.url ?? null,
    ready: current !== null && !importing,
    tracing,
    importing,
    error,
    importLayers,
    prewarm,
  };
}
