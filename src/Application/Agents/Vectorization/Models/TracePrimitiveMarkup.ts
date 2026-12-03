import type { VectorizeShapeFit } from "@/Application/Ports/Types/VectorizeShapeFit";

import { TraceFrameMapping } from "./TraceFrameMapping";

export class TracePrimitiveMarkup
{
  static markup(fit: VectorizeShapeFit, mapping: TraceFrameMapping, id: string, paint: string): string
  {
    if (fit.shape === "ring") {
      return TracePrimitiveMarkup.ring(fit, mapping, id, paint);
    }

    const attributes = `id="${id}" fill="${paint}"`;

    if (!mapping.axisAligned || (fit.shape === "ellipse" && fit.angle !== 0 && !mapping.uniform)) {
      return TracePrimitiveMarkup.element(fit, attributes, `${mapping.serialize()}${TracePrimitiveMarkup.turn(fit)}`);
    }

    const { a, d } = mapping.matrix;
    const n = (value: number): string => TraceFrameMapping.number(value);

    if (fit.shape === "rect") {
      const box = mapping.box([fit.x, fit.y, fit.width, fit.height]);

      return `<rect ${attributes} x="${n(box.x)}" y="${n(box.y)}" width="${n(box.width)}" height="${n(box.height)}"/>`;
    }

    const center = mapping.point({ x: fit.cx, y: fit.cy });
    const [rx, ry] = fit.shape === "circle" ? [fit.r, fit.r] : [fit.rx, fit.ry];

    if (fit.shape === "circle" && mapping.uniform) {
      return `<circle ${attributes} cx="${n(center.x)}" cy="${n(center.y)}" r="${n(rx * Math.abs(a))}"/>`;
    }

    const angle = fit.shape === "ellipse" ? fit.angle * Math.sign(a * d) : 0;
    const turn = angle === 0 ? "" : ` transform="rotate(${n(angle)} ${n(center.x)} ${n(center.y)})"`;

    return `<ellipse ${attributes} cx="${n(center.x)}" cy="${n(center.y)}" rx="${n(rx * Math.abs(a))}" ry="${n(ry * Math.abs(d))}"${turn}/>`;
  }

  private static ring(fit: Extract<VectorizeShapeFit, { shape: "ring" }>, mapping: TraceFrameMapping, id: string, paint: string): string
  {
    const n = (value: number): string => TraceFrameMapping.number(value);
    const middle = (fit.r + fit.inner) / 2;
    const width = fit.r - fit.inner;

    if (!mapping.uniform) {
      return `<circle id="${id}" fill="none" stroke="${paint}" stroke-width="${n(width)}" cx="${n(fit.cx)}" cy="${n(fit.cy)}" r="${n(middle)}" transform="${mapping.serialize()}"/>`;
    }

    const center = mapping.point({ x: fit.cx, y: fit.cy });
    const scale = Math.abs(mapping.matrix.a);

    return `<circle id="${id}" fill="none" stroke="${paint}" stroke-width="${n(width * scale)}" cx="${n(center.x)}" cy="${n(center.y)}" r="${n(middle * scale)}"/>`;
  }

  private static element(fit: Exclude<VectorizeShapeFit, { shape: "ring" }>, attributes: string, transform: string): string
  {
    const n = (value: number): string => TraceFrameMapping.number(value);

    switch (fit.shape) {
      case "circle":
        return `<circle ${attributes} cx="${n(fit.cx)}" cy="${n(fit.cy)}" r="${n(fit.r)}" transform="${transform}"/>`;

      case "ellipse":
        return `<ellipse ${attributes} cx="${n(fit.cx)}" cy="${n(fit.cy)}" rx="${n(fit.rx)}" ry="${n(fit.ry)}" transform="${transform}"/>`;

      case "rect":
        return `<rect ${attributes} x="${n(fit.x)}" y="${n(fit.y)}" width="${n(fit.width)}" height="${n(fit.height)}" transform="${transform}"/>`;
    }
  }

  private static turn(fit: Exclude<VectorizeShapeFit, { shape: "ring" }>): string
  {
    const n = (value: number): string => TraceFrameMapping.number(value);

    return fit.shape === "ellipse" && fit.angle !== 0 ? ` rotate(${n(fit.angle)} ${n(fit.cx)} ${n(fit.cy)})` : "";
  }
}
