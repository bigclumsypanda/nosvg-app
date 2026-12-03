// Some platforms (WebKitGTK on Linux/Wayland) do not expose a copied bitmap to ClipboardEvent; read it natively.

export interface ClipboardImage
{
  readonly png: Uint8Array;
  readonly width: number;
  readonly height: number;
}
