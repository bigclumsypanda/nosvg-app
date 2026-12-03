import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextMeasureFont } from "../Interfaces/TextMeasureFont";
import { TextBlockReader } from "./TextBlockReader";
import { TextPresentation } from "./TextPresentation";

export class TextFontResolver
{
  static resolve(chain: readonly SvgElement[]): TextMeasureFont
  {
    const size = TextBlockReader.number(TextPresentation.inherited(chain, "font-size")) ?? TEXT_BOX_DEFAULTS.fontSize;

    return {
      family: TextPresentation.inherited(chain, "font-family") ?? TEXT_BOX_DEFAULTS.fontFamily,
      size,
      weight: TextPresentation.inherited(chain, "font-weight") ?? "400",
      style: TextPresentation.inherited(chain, "font-style") ?? "normal",
      letterSpacing: TextBlockReader.number(TextPresentation.inherited(chain, "letter-spacing")) ?? 0,
    };
  }
}
