import { useEffect, useState } from "react";

import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";
import type { HomeProjectPreviewService } from "@/Application/Home/Interfaces/HomeProjectPreviewService";
import type { HomeProjectPreviewView } from "@/Views/Models/Home/Interfaces/HomeProjectPreviewView";

export function useHomeProjectPreview(service: HomeProjectPreviewService, document: HomeDocument | null): HomeProjectPreviewView | null
{
  const [preview, setPreview] = useState<HomeProjectPreviewView | null>(null);
  const documentId = document?.id;
  const filePath = document?.filePath;
  const isMissing = document?.isMissing ?? true;

  useEffect(() => {
    setPreview(null);

    if (documentId === undefined || filePath === undefined || isMissing) {
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | null = null;
    let active = true;

    void service.load({ id: documentId, filePath, isMissing }, controller.signal).then((loaded) => {
      if (!active || loaded === null || typeof URL.createObjectURL !== "function") {
        return;
      }

      const buffer = new ArrayBuffer(loaded.bytes.byteLength);
      new Uint8Array(buffer).set(loaded.bytes);
      objectUrl = URL.createObjectURL(new Blob([buffer], { type: "image/png" }));
      setPreview({ url: objectUrl, transparent: loaded.transparent });
    }).catch(() => undefined);

    return () => {
      active = false;
      controller.abort();

      if (objectUrl !== null && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [documentId, filePath, isMissing, service]);

  return preview;
}
