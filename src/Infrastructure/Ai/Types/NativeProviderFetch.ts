import type { NativeProviderFetchOptions } from "../Interfaces/NativeProviderFetchOptions";

export type NativeProviderFetch = (input: RequestInfo | URL, init?: RequestInit & NativeProviderFetchOptions) => Promise<Response>;
