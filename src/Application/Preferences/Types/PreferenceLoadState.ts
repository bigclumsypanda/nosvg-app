import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";

export type PreferenceLoadState = { readonly status: "ok"; readonly value: AppPreferenceValue } | { readonly status: "missing" | "unusable" | "unavailable"; readonly value: null };
