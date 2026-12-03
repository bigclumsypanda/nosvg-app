import type { Lab65 } from "culori/fn";

import { MutationIdSlug } from "../../Models/MutationIdSlug";
import { TRACE_COLOR_ROLE_NAMES, TRACE_COLOR_SHADE } from "../Config/TraceColorRoles";
import type { TraceLayerColor } from "../Interfaces/TraceLayerColor";
import type { TraceColorLanguage } from "../Types/TraceColorLanguage";
import type { TraceColorRole } from "../Types/TraceColorRole";
import { TraceColorSpace } from "./TraceColorSpace";

export class TraceColorNamer
{
  private static readonly CYRILLIC = /\p{Script=Cyrillic}/u;

  static name(layerName: string, colors: readonly TraceLayerColor[]): { readonly id: string; readonly name: string; readonly color: TraceLayerColor }[]
  {
    const language: TraceColorLanguage = TraceColorNamer.CYRILLIC.test(layerName) ? "ru" : "en";
    const slug = MutationIdSlug.slug(layerName);
    const main = colors[0];
    const used = new Map<string, number>();

    return colors.map((entry) => {
      const role = colors.length === 1 ? "only" : TraceColorNamer.role(entry, main);
      const swatch = TraceColorSpace.swatch(entry.color);
      const word = role === "named" ? TraceColorNamer.colorWord(entry.color, swatch, language) : TRACE_COLOR_ROLE_NAMES[language][role];
      const count = (used.get(word) ?? 0) + 1;

      used.set(word, count);

      const label = count === 1 ? word : `${word} ${count}`;
      const key = TraceColorNamer.idKey(role, swatch.name);

      return {
        id: count === 1 ? `${slug}-${key}` : `${slug}-${key}-${count}`,
        name: language === "ru" ? `${layerName}: ${label}` : `${layerName} ${label}`,
        color: entry,
      };
    });
  }

  private static role(entry: TraceLayerColor, main: TraceLayerColor | undefined): TraceColorRole
  {
    if (entry === main) {
      return "main";
    }

    if (main === undefined) {
      return "named";
    }

    const own = TraceColorSpace.lab(entry.color);
    const reference = TraceColorSpace.lab(main.color);
    const lightness = own.l - reference.l;
    const shade = TraceColorNamer.sameHue(own, reference) && Math.abs(lightness) >= TRACE_COLOR_SHADE.minLightnessDistance;

    const sameName = TraceColorSpace.swatch(entry.color) === TraceColorSpace.swatch(main.color);

    if (!shade && !sameName) {
      return "named";
    }

    return lightness < 0 ? "shadow" : "highlight";
  }

  private static sameHue(left: Lab65, right: Lab65): boolean
  {
    const neutral = (color: Lab65): boolean => Math.hypot(color.a, color.b) < TRACE_COLOR_SHADE.neutralChroma;

    if (neutral(left) || neutral(right)) {
      return neutral(left) && neutral(right);
    }

    const degrees = Math.abs(Math.atan2(left.b, left.a) - Math.atan2(right.b, right.a)) * 180 / Math.PI;

    return Math.min(degrees, 360 - degrees) <= TRACE_COLOR_SHADE.maxHueDegrees;
  }

  private static idKey(role: TraceColorRole, swatchName: string): string
  {
    switch (role) {
      case "only":
      case "main":
        return "color";

      case "named":
        return MutationIdSlug.slug(swatchName);

      default:
        return role;
    }
  }

  private static colorWord(hex: string, swatch: ReturnType<typeof TraceColorSpace.swatch>, language: TraceColorLanguage): string
  {
    const [r, g, b] = swatch.rgb;
    const swatchHex = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

    if (TraceColorSpace.difference(hex, swatchHex) > TRACE_COLOR_SHADE.maxSwatchDistance) {
      return TRACE_COLOR_ROLE_NAMES[language].tone;
    }

    return language === "ru" ? swatch.ru : swatch.name.toLowerCase();
  }
}
