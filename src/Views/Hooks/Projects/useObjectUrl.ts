import { useEffect, useState } from "react";

export function useObjectUrl(bytes: Uint8Array | null, mediaType: string): string | null
{
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (bytes === null) {
      setUrl(null);

      return;
    }

    const next = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mediaType }));
    setUrl(next);

    return () => URL.revokeObjectURL(next);
  }, [bytes, mediaType]);

  return url;
}
