import type { TextFont } from "../Interfaces/TextFont";
import type { TextFontWeight } from "../Types/TextFontWeight";

const OFL = "SIL OFL 1.1";

export const TEXT_FONTS: readonly TextFont[] = [
  { id: "inter", family: "Inter", label: "Inter", category: "sans", license: OFL, faces: { "400": "Inter-400.ttf", "700": "Inter-700.ttf" } },
  { id: "open-sans", family: "Open Sans", label: "Open Sans", category: "sans", license: OFL, faces: { "400": "OpenSans-400.ttf", "700": "OpenSans-700.ttf" } },
  { id: "roboto", family: "Roboto", label: "Roboto", category: "sans", license: OFL, faces: { "400": "Roboto-400.ttf", "700": "Roboto-700.ttf" } },
  { id: "lato", family: "Lato", label: "Lato", category: "sans", license: OFL, faces: { "400": "Lato-400.ttf", "700": "Lato-700.ttf" } },
  { id: "montserrat", family: "Montserrat", label: "Montserrat", category: "sans", license: OFL, faces: { "400": "Montserrat-400.ttf", "700": "Montserrat-700.ttf" } },
  { id: "manrope", family: "Manrope", label: "Manrope", category: "sans", license: OFL, faces: { "400": "Manrope-400.ttf", "700": "Manrope-700.ttf" } },
  { id: "rubik", family: "Rubik", label: "Rubik", category: "sans", license: OFL, faces: { "400": "Rubik-400.ttf", "700": "Rubik-700.ttf" } },
  { id: "nunito", family: "Nunito", label: "Nunito", category: "sans", license: OFL, faces: { "400": "Nunito-400.ttf", "700": "Nunito-700.ttf" } },
  { id: "arimo", family: "Arimo", label: "Arimo", category: "sans", license: OFL, faces: { "400": "Arimo-400.ttf", "700": "Arimo-700.ttf" } },
  { id: "carlito", family: "Carlito", label: "Carlito", category: "sans", license: OFL, faces: { "400": "Carlito-400.ttf", "700": "Carlito-700.ttf" } },
  { id: "playfair", family: "Playfair Display", label: "Playfair Display", category: "serif", license: OFL, faces: { "400": "PlayfairDisplay-400.ttf", "700": "PlayfairDisplay-700.ttf" } },
  { id: "pt-serif", family: "PT Serif", label: "PT Serif", category: "serif", license: OFL, faces: { "400": "PTSerif-400.ttf", "700": "PTSerif-700.ttf" } },
  { id: "lora", family: "Lora", label: "Lora", category: "serif", license: OFL, faces: { "400": "Lora-400.ttf", "700": "Lora-700.ttf" } },
  { id: "tinos", family: "Tinos", label: "Tinos", category: "serif", license: OFL, faces: { "400": "Tinos-400.ttf", "700": "Tinos-700.ttf" } },
  { id: "oswald", family: "Oswald", label: "Oswald", category: "display", license: OFL, faces: { "400": "Oswald-400.ttf", "700": "Oswald-700.ttf" } },
  { id: "exo-2", family: "Exo 2", label: "Exo 2", category: "display", license: OFL, faces: { "400": "Exo2-400.ttf", "700": "Exo2-700.ttf" } },
  { id: "comfortaa", family: "Comfortaa", label: "Comfortaa", category: "display", license: OFL, faces: { "400": "Comfortaa-400.ttf", "700": "Comfortaa-700.ttf" } },
  { id: "jetbrains-mono", family: "JetBrains Mono", label: "JetBrains Mono", category: "mono", license: OFL, faces: { "400": "JetBrainsMono-400.ttf", "700": "JetBrainsMono-700.ttf" } },
  { id: "source-code-pro", family: "Source Code Pro", label: "Source Code Pro", category: "mono", license: OFL, faces: { "400": "SourceCodePro-400.ttf", "700": "SourceCodePro-700.ttf" } },
  { id: "cousine", family: "Cousine", label: "Cousine", category: "mono", license: OFL, faces: { "400": "Cousine-400.ttf", "700": "Cousine-700.ttf" } },
  { id: "caveat", family: "Caveat", label: "Caveat", category: "script", license: OFL, faces: { "400": "Caveat-400.ttf", "700": "Caveat-700.ttf" } },
  { id: "marck-script", family: "Marck Script", label: "Marck Script", category: "script", license: OFL, faces: { "400": "MarckScript-400.ttf" } },
];

export const DEFAULT_TEXT_FONT_ID = "inter";

export const TEXT_FONT_ASSET_PATH = "/fonts";

export const TEXT_FONT_WEIGHTS: readonly TextFontWeight[] = ["400", "700"];

export const TEXT_FONT_GENERIC_FALLBACK: Readonly<Record<string, string>> = {
  sans: "sans-serif",
  serif: "serif",
  mono: "monospace",
  display: "sans-serif",
  script: "cursive",
};

export const TEXT_FONT_SIZE_RANGE = {
  minimum: 1,
  maximum: 2000,
} as const;

export const TEXT_CONTENT_MAX_LENGTH = 2000;
