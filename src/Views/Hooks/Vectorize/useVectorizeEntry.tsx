import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import { TraceSourceResolver } from "@/Application/Agents/Vectorization/Models/TraceSourceResolver";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { useExperimentalFeaturesSnapshot } from "@/Views/Providers/Experimental/experimental-features-context";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import { VectorizeDialog } from "../../Containers/Vectorize/VectorizeDialog";
import type { VectorizeDialogTarget } from "../../Models/Vectorize/Types/VectorizeDialogTarget";
import { VectorizeAgentDraft } from "../../Models/Vectorize/VectorizeAgentDraft";
import type { VectorizeEntry } from "./Interfaces/VectorizeEntry";
import type { VectorizeEntryInput } from "./Interfaces/VectorizeEntryInput";

export function useVectorizeEntry(input: VectorizeEntryInput): VectorizeEntry
{
  const { vectorizer, layerEditing, activeFrameId, showCanvas, selectFrame, draft, onChanged } = input;
  const { t } = useTranslation("editor");
  const { notify } = useNotifications();
  const enabled = useExperimentalFeaturesSnapshot().assistedVectorization === true;
  const [target, setTarget] = useState<VectorizeDialogTarget | null>(null);

  const menu = useMemo(() => {
    if (!enabled) {
      return layerEditing;
    }

    const available = (frameId: string, layerId: string): boolean => {
      const scope = vectorizer();

      return scope !== null && TraceSourceResolver.resolve(scope.context, { layerId, frameId }).ok;
    };

    const open = (frameId: string, layerId: string): void => {
      const frame = vectorizer()?.context.frames.frame(frameId);
      const name = frame?.ok === true ? frame.engine.manifest.layers[layerId]?.name : undefined;

      setTarget({ kind: "layer", frameId, layerId, name: name ?? layerId });
    };

    return { ...layerEditing, vectorize: { available, open } };
  }, [enabled, layerEditing, vectorizer]);

  const askAgent = (asked: VectorizeDialogTarget, settings: TraceDialogSettings): void => {
    setTarget(null);
    showCanvas();

    if (asked.kind === "layer") {
      selectFrame(asked.frameId as FrameId);
    }

    draft(VectorizeAgentDraft.parts(asked, settings, (key, options) => (options === undefined ? t(key) : t(key, options))));
  };

  const imported = (frameId: string): void => {
    setTarget(null);
    selectFrame(frameId as FrameId);
    showCanvas();
    onChanged();
    notify(t("vectorize.imported"), { tone: "success" });
  };

  const dialog = enabled && <VectorizeDialog activeFrameId={activeFrameId} target={target} vectorizer={vectorizer} onAskAgent={askAgent} onClose={() => setTarget(null)} onImported={imported} />;

  return {
    dialog,
    layerEditing: menu,
    ...(enabled ? { openFile: (file: WorkspaceFile) => setTarget({ kind: "file", file }) } : {}),
  };
}
