import type { ProviderPreset } from "@/Application/Providers/Interfaces/ProviderPreset";
import type { PiProviderDraft } from "@/Application/Providers/Pi/Types/PiProviderDraft";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { ProviderPresetMatcher } from "@/Application/Providers/Profiles/ProviderPresetMatcher";

import type { PiProviderFormState } from "./Interfaces/PiProviderFormState";

export class PiProviderFormModel
{
  static create(): PiProviderFormState
  {
    return { id: null, preset: null, name: "", baseUrl: "", signIn: "api-key", key: "" };
  }

  static edit(provider: PiProviderSummary): PiProviderFormState
  {
    const preset = ProviderPresetMatcher.forProfile(provider.kind, provider.baseUrl);

    return { id: provider.id, preset, name: provider.name, baseUrl: provider.baseUrl, signIn: PiProviderFormModel.firstSignIn(preset), key: "" };
  }

  static choose(state: PiProviderFormState, preset: ProviderPreset): PiProviderFormState
  {
    const server = preset.baseUrl === "";
    const keepsName = state.id !== null && state.name.trim() !== "";
    const serverAddress = state.preset?.baseUrl === "" ? state.baseUrl : "";
    const presetName = server ? "" : preset.name;

    return {
      ...state,
      preset,
      name: keepsName ? state.name : presetName,
      baseUrl: server ? serverAddress : preset.baseUrl,
      signIn: PiProviderFormModel.firstSignIn(preset),
      key: "",
    };
  }

  static withServer(state: PiProviderFormState, name: string, url: string, previousName: string | undefined): PiProviderFormState
  {
    const named = state.name.trim() !== "" && state.name !== previousName;

    return { ...state, baseUrl: url, name: named ? state.name : name };
  }

  static canSave(state: PiProviderFormState): boolean
  {
    return state.preset !== null && state.name.trim() !== "" && state.baseUrl.trim() !== "";
  }

  static draft(state: PiProviderFormState): PiProviderDraft
  {
    const preset = state.preset;
    const server = preset === null || preset.baseUrl === "";

    return {
      id: state.id,
      name: state.name.trim(),
      kind: server ? ProviderPresetMatcher.serverKind(state.baseUrl) : preset.kind,
      baseUrl: state.baseUrl.trim(),
    };
  }

  static key(state: PiProviderFormState): string | null
  {
    const key = state.key.trim();

    return (state.signIn === "api-key" || state.signIn === "none") && key !== "" ? key : null;
  }

  // An edit that moves the profile to another host must not carry its saved key along.
  static movedHost(before: string, after: string): boolean
  {
    try {
      return new URL(before).origin !== new URL(after).origin;
    } catch {
      return before !== after;
    }
  }

  private static firstSignIn(preset: ProviderPreset): PiProviderFormState["signIn"]
  {
    return preset.signIn[0] ?? "api-key";
  }
}
