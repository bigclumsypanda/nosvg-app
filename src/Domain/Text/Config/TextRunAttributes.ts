import type { TextRunField } from "../Types/TextRunField";

export const TEXT_RUN_EDITABLE_FIELDS: readonly TextRunField[] = ["fontFamily", "fontSize", "fontWeight", "fill"];

export const TEXT_RUN_METRIC_FIELDS: readonly TextRunField[] = ["fontFamily", "fontSize", "fontWeight"];

export const TEXT_RUN_ATTRIBUTE_NAMES: Readonly<Record<TextRunField, string>> = {
  fontFamily: "font-family",
  fontSize: "font-size",
  fontWeight: "font-weight",
  fill: "fill",
};
