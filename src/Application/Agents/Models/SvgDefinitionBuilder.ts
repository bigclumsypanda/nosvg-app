import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { FilterDefinitionRequest } from "../Interfaces/FilterDefinitionRequest";
import type { GradientDefinitionRequest } from "../Interfaces/GradientDefinitionRequest";
import type { GradientStop } from "../Interfaces/GradientStop";

export class SvgDefinitionBuilder
{
  static gradient(request: GradientDefinitionRequest): SvgElement
  {
    const attrs: [string, string][] = [
      ["id", request.id],
      ["gradientUnits", request.units],
      ...Object.entries(request.coordinates).map(([name, value]): [string, string] => [name, SvgDefinitionBuilder.number(value)]),
    ];

    if (request.transform !== undefined) {
      attrs.push(["gradientTransform", request.transform]);
    }

    return {
      kind: "element",
      name: request.kind === "linear" ? "linearGradient" : "radialGradient",
      attrs,
      children: request.stops.map((stop) => SvgDefinitionBuilder.stop(stop)),
    };
  }

  static filter(request: FilterDefinitionRequest): SvgElement
  {
    const region = request.region;
    const attrs: [string, string][] = [["id", request.id]];

    if (region !== undefined) {
      for (const [name, fraction] of [["x", region.x], ["y", region.y], ["width", region.width], ["height", region.height]] as const) {
        attrs.push([name, SvgDefinitionBuilder.percentage(fraction)]);
      }
    }

    return { kind: "element", name: "filter", attrs, children: [SvgDefinitionBuilder.primitive(request)] };
  }

  private static primitive(request: FilterDefinitionRequest): SvgElement
  {
    if (request.kind === "blur") {
      return {
        kind: "element",
        name: "feGaussianBlur",
        attrs: [["stdDeviation", SvgDefinitionBuilder.number(request.blur)]],
        children: [],
      };
    }

    const offset = request.offset ?? { x: 0, y: 0 };

    const attrs: [string, string][] = [
      ["dx", SvgDefinitionBuilder.number(offset.x)],
      ["dy", SvgDefinitionBuilder.number(offset.y)],
      ["stdDeviation", SvgDefinitionBuilder.number(request.blur)],
    ];

    if (request.color !== undefined) {
      attrs.push(["flood-color", request.color]);
    }

    if (request.opacity !== undefined) {
      attrs.push(["flood-opacity", SvgDefinitionBuilder.number(request.opacity)]);
    }

    return { kind: "element", name: "feDropShadow", attrs, children: [] };
  }

  private static stop(stop: GradientStop): SvgElement
  {
    const attrs: [string, string][] = [
      ["offset", SvgDefinitionBuilder.number(stop.offset)],
      ["stop-color", stop.color],
    ];

    if (stop.opacity !== undefined) {
      attrs.push(["stop-opacity", SvgDefinitionBuilder.number(stop.opacity)]);
    }

    return { kind: "element", name: "stop", attrs, children: [] };
  }

  private static number(value: number): string
  {
    return String(GeometryNumber.round(value, 4));
  }

  private static percentage(fraction: number): string
  {
    return `${GeometryNumber.round(fraction * 100, 2)}%`;
  }
}
