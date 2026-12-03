import type { TFunction } from "i18next";
import { useEffect, useRef } from "react";

import { ExternalOpenQueueFactory } from "@/Application/Documents/ExternalOpen/ExternalOpenQueueFactory";
import { FileDropNaming } from "@/Application/Documents/FileDrop/FileDropNaming";
import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export function useNativeOpenAndDropListeners(
  bridge: NativeBridge,
  handleDrop: (inputs: readonly FileDropInput[], position?: Point) => Promise<void>,
  homeService: HomeService,
  t: TFunction,
  showEditorRef: React.RefObject<(session: EditorSession) => Promise<boolean>>,
): void
{
  const workflowRef = useRef(homeService.workflows);
  const translationRef = useRef(t);
  const handleDropRef = useRef(handleDrop);
  workflowRef.current = homeService.workflows;
  translationRef.current = t;
  handleDropRef.current = handleDrop;
  const { notify } = useNotifications();

  useEffect(() => {
    if (bridge.listenForFileDrops === undefined) {
      return;
    }

    let disposed = false;
    let unsubscribe: (() => void) | null = null;

    void bridge
      .listenForFileDrops((event) => {
        if (disposed || event.type !== "drop") {
          return;
        }

        void handleDropRef.current(event.paths.map((path) => ({ path, name: FileDropNaming.baseNameOf(path) })), event.position);
      })
      .then((cleanup) => {
        if (disposed) {
          cleanup();
        } else {
          unsubscribe = cleanup;
        }
      });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [bridge]);

  useEffect(() => {
    if (bridge.listenForExternalOpens === undefined) {
      return;
    }

    let disposed = false;

    const queue = ExternalOpenQueueFactory.create(async (path) => {
      try {
        const session = await workflowRef.current.openDocumentPath(path);

        if (disposed) {
          session.dispose();

          return true;
        }

        return await showEditorRef.current(session);
      } catch {
        if (!disposed) {
          notify(translationRef.current("home:openFailed", { name: FileDropNaming.baseNameOf(path) }), { tone: "error" });
        }

        return true;
      }
    });

    let unsubscribe: (() => void) | null = null;

    void bridge
      .listenForExternalOpens((event) => {
        if (!disposed) {
          queue.enqueue(event);
        }
      })
      .then((cleanup) => {
        if (disposed) {
          cleanup();
        } else {
          unsubscribe = cleanup;
        }
      })
      .catch(() => {
        if (!disposed) {
          console.debug("[nosvg] external-open listener unavailable");
        }
      });

    return () => {
      disposed = true;
      unsubscribe?.();
      queue.dispose();
    };
  }, [bridge, notify, showEditorRef]);
}
