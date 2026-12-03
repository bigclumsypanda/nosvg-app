import { setNonce } from "react-colorful";

// Release CSP is style-src 'self' plus a per-load nonce: a <style> injected later without it is dropped.
export class InlineStyleNonce
{
  static share(document: Document): void
  {
    const nonce = document.querySelector<HTMLStyleElement>("style[nonce]")?.nonce ?? "";

    if (nonce === "") {
      return;
    }

    setNonce(nonce);
    Reflect.set(globalThis, "__webpack_nonce__", nonce);
  }
}
