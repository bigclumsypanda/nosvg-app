// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";

function sanitize(input: string, options?: Parameters<typeof SvgSanitizer.sanitize>[1])
{
  return SvgSanitizer.sanitize(input, options);
}

describe("sanitize — hostile fixtures become inert", () => {
  it("removes script elements and event handlers", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><g onclick="alert(2)"><rect width="1" height="1" onload="steal()"/></g></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("script");
    expect(result.svg).not.toContain("onclick");
    expect(result.svg).not.toContain("onload");
    expect(result.svg).toContain("<rect");
    expect(result.warnings.some((w) => w.code === "element.active")).toBe(true);
    expect(result.warnings.some((w) => w.code === "attribute.active")).toBe(true);
  });

  it("removes javascript: references", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><a xlink:href="javascript:alert(1)"><rect width="1" height="1"/></a></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toMatch(/javascript/i);
    expect(result.svg).not.toContain("<a");
  });

  it("removes external image/font/CSS loads", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <image xlink:href="http://evil.example/x.png" width="1" height="1"/>
        <image href="https://evil.example/y.png" width="1" height="1"/>
        <image href="file:///etc/passwd" width="1" height="1"/>
        <rect fill="url(http://evil.example/paint)" width="1" height="1"/>
        <rect fill="url(https://evil.example/g)" width="1" height="1"/>
        <rect filter="url(//evil.example/f)" width="1" height="1"/>
      </svg>`);

    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("evil.example");
    expect(result.svg).not.toMatch(/file:\/\//);
    expect(result.svg.match(/<rect/g)).toHaveLength(3);
    expect(result.warnings.some((w) => w.code === "reference.external")).toBe(true);
  });

  it("removes url() from non-reference attributes (regression: font-family remote font)", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><text font-family="url(http://evil.example/font.woff)">x</text><text font-family="sans-serif">y</text></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("evil.example");
    expect(result.svg).not.toMatch(/url\(/);
    expect(result.svg).toContain("sans-serif");
    expect(result.warnings.some((w) => w.code === "reference.external")).toBe(true);
  });

  it("keeps LOCAL url(#...) references on non-reference attributes (no regression)", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"/></defs><text font-family="url(#g)">x</text><rect fill="url(#g)" width="1" height="1"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('font-family="url(#g)"');
    expect(result.svg).toContain('fill="url(#g)"');
    expect(result.svg).toContain('id="g"');
    const evil = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><text font-family="url(//evil.example/f.woff)">x</text><text font-family="url(data:font/woff;base64,AAAA)">y</text></svg>`);
    expect(evil.svg).not.toContain("evil.example");
    expect(evil.svg).not.toContain("data:font");
  });

  it("keeps QUOTED local url('#...') on non-reference attributes, rejects quoted remote", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"/></defs><text font-family="url('#g')">x</text></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain("#g");
    expect(result.svg).toContain("url(");
    const remote = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><text font-family="url('http://evil.example/f.woff')">x</text></svg>`);
    expect(remote.svg).not.toContain("evil.example");
    expect(remote.warnings.some((w) => w.code === "reference.external")).toBe(true);
  });

  it("removes stylesheets and CSS url()/expression/@import", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg">
        <style>@import url("http://evil/css"); rect { fill: url(http://evil/x) }</style>
        <rect style="fill: url(http://evil/x); fill: #ff0000; expression(alert(1))" width="1" height="1"/>
        <text style="font-family: url(http://evil/font)">t</text>
      </svg>`);

    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("<style");
    expect(result.svg).not.toMatch(/url\(/);
    expect(result.svg).not.toMatch(/expression/i);
    expect(result.svg).not.toMatch(/@import/i);
    expect(result.svg).toContain("fill: #ff0000");
    expect(result.warnings.some((w) => w.code === "element.active")).toBe(true);
    expect(result.warnings.some((w) => w.code === "css.removed")).toBe(true);
  });

  it("removes foreignObject/HTML content", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><p>hi</p></body></foreignObject><rect width="1" height="1"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("foreignObject");
    expect(result.svg).not.toContain("<p>");
    expect(result.svg).toContain("<rect");
  });

  it("rejects namespace tricks (foreign subtree does not survive)", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><g xmlns="http://evil.example/ns"><rect width="1" height="1"/></g><rect width="2" height="2"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("evil.example");
    expect(result.svg).toContain('<rect width="2" height="2"/>');
  });

  it("renames duplicate ids instead of rejecting the document", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><g id="dup"/><rect id="dup" width="1" height="1"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.warnings.map((warning) => warning.code)).toContain("attribute.renamed");
    expect(result.svg).toContain('<g id="dup"/>');
    expect(result.svg).toContain('id="dup-2"');
  });

  it("renames a duplicate id around ids the document already uses", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><g id="dup"/><rect id="dup" width="1" height="1"/><rect id="dup-2" width="1" height="1"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('id="dup-3"');
    expect(result.svg).toContain('id="dup-2"');
  });

  it("keeps a reference resolving to the element that owned the id first", () => {
    const result = sanitize(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="paint"><stop offset="0" stop-color="#000"/></linearGradient></defs><rect id="paint" width="1" height="1"/><rect fill="url(#paint)" width="1" height="1"/></svg>`,
    );

    expect(result.errors).toEqual([]);
    expect(result.warnings.map((warning) => warning.code)).not.toContain("reference.missing");
    expect(result.svg).toContain('<linearGradient id="paint">');
    expect(result.svg).toContain('id="paint-2"');
  });

  it("keeps the whole artwork renderable when a layer and a definition share an id", () => {
    const result = sanitize(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-nosvg-id="hair" id="hair"><path d="M0 0 L1 1"/></g><defs id="nosvg-defs"><linearGradient id="hair"><stop offset="0" stop-color="#000"/></linearGradient></defs></svg>`,
    );

    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('<path d="M0 0 L1 1"/>');
  });

  it("rejects duplicate managed ids with a fatal error", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="wall"/><g data-nosvg-id="wall"/></svg>`);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]?.message).toContain("duplicate managed id");
  });

  it("warns on broken local references but keeps them inert", () => {
    const result = sanitize(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"/></defs><rect fill="url(#missing)" width="1" height="1"/><rect fill="url(#g)" width="2" height="2"/></svg>`,
    );

    expect(result.errors).toEqual([]);
    expect(result.warnings.some((w) => w.code === "reference.missing")).toBe(true);
    expect(result.svg).toContain('fill="url(#missing)"');
    expect(result.svg).toContain('fill="url(#g)"');
  });

  it("rejects deeply nested input before parsing", () => {
    const depth = 300;
    const nested = `<svg xmlns="http://www.w3.org/2000/svg">${"<g>".repeat(depth)}${"</g>".repeat(depth)}</svg>`;
    const result = sanitize(nested);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]?.message).toMatch(/depth limit/);
  });

  it("removes oversized attributes", () => {
    const huge = "x".repeat(5000);
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" data-nosvg-id="${huge}"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain(huge);
  });

  it("enforces the per-element attribute cap instead of only warning", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="red" stroke="blue" opacity="0.5" display="inline" visibility="visible" color="black"/></svg>`, {
      limits: { maxAttributesPerElement: 4 },
    });

    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('fill="red"');
    expect(result.svg).toContain('stroke="blue"');
    expect(result.svg).not.toContain("visibility");
    expect(result.warnings.some((w) => w.code === "attribute.removed")).toBe(true);
  });

  it("preserves large path data and fallback-color paint references", () => {
    const big = `M0 0${"L10 10".repeat(2000)}`;
    expect(big.length).toBeGreaterThan(4096);
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${big}" fill="red url(#g)"/><defs><linearGradient id="g"/></defs></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain(big);
    expect(result.svg).toContain("red url(#g)");
    const evil = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><rect fill="red url(http://evil.example/g)" width="1" height="1"/></svg>`);
    expect(evil.svg).not.toContain("evil.example");
  });

  it("hostile AI fragments sanitize through the same path", () => {
    const result = sanitize(`<g data-nosvg-id="door"><script>hack()</script><rect width="1" height="1" onclick="x()" fill="url(http://evil)"/></g>`, { fragment: true });
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("script");
    expect(result.svg).not.toContain("onclick");
    expect(result.svg).not.toMatch(/http:\/\/evil/);
    expect(result.svg).toContain('data-nosvg-id="door"');
    expect(result.svg).toContain("<rect");
  });
});

describe("sanitize — safe fixtures are preserved", () => {
  it("preserves gradients, masks, clips, patterns, markers and filters", () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
        <radialGradient id="rg"><stop offset="0" stop-color="#fff"/></radialGradient>
        <pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#f00"/></pattern>
        <mask id="m"><rect width="100" height="100" fill="#fff"/></mask>
        <clipPath id="c"><circle cx="50" cy="50" r="40"/></clipPath>
        <marker id="mk" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0L6 3L0 6z" fill="#000"/></marker>
        <filter id="f"><feGaussianBlur stdDeviation="2"/><feOffset dx="1" dy="1"/></filter>
      </defs>
      <rect width="100" height="100" fill="url(#g)" mask="url(#m)" clip-path="url(#c)" filter="url(#f)"/>
      <circle cx="10" cy="10" r="8" fill="url(#rg)"/>
      <path d="M0 0L100 100" stroke="#000" marker-start="url(#mk)" marker-end="url(#mk)"/>
      <rect x="50" y="50" width="10" height="10" fill="url(#p)"/>
    </svg>`;

    const result = sanitize(input);
    expect(result.errors).toEqual([]);

    for (
      const fragment of [
        "linearGradient",
        "radialGradient",
        "pattern",
        "mask",
        "clipPath",
        "marker",
        "filter",
        "feGaussianBlur",
        "url(#g)",
        "url(#m)",
        "url(#c)",
        "url(#f)",
        "url(#mk)",
      ]
    ) {
      expect(result.svg, fragment).toContain(fragment);
    }
  });

  it("preserves use/symbol, nested transforms and text", () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs><symbol id="s"><rect width="10" height="10" fill="#0f0"/></symbol></defs>
      <use href="#s" transform="translate(10, 10) scale(2)"/>
      <g transform="translate(0, 0)"><g transform="rotate(45)"><circle r="5"/></g></g>
      <text x="10" y="10" font-family="sans-serif" font-size="12">Hello <tspan fill="#f00">world</tspan></text>
    </svg>`;

    const result = sanitize(input);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain("<use");
    expect(result.svg).toContain('href="#s"');
    expect(result.svg).toContain("translate(10, 10) scale(2)");
    expect(result.svg).toContain("<text");
    expect(result.svg).toContain('Hello <tspan fill="#f00">world</tspan>');
  });

  it("preserves embedded raster images (data:image)", () => {
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==";
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><image href="${png}" width="8" height="8"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain("data:image/png;base64");
  });

  it("preserves documents carrying an XML prolog (canonical artwork form)", () => {
    const hostile =
      `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>hack()</script><g data-nosvg-id="wall" id="wall" onclick="x()"><rect width="10" height="10"/></g></svg>`;

    const result = sanitize(hostile);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('data-nosvg-id="wall"');
    expect(result.svg).toContain('viewBox="0 0 10 10"');
    expect(result.svg).not.toContain("script");
    expect(result.svg).not.toContain("onclick");
  });

  it("keeps NoSVG managed ids and adds the required namespaces", () => {
    const result = sanitize(`<svg><g data-nosvg-id="wall" data-x="1" id="wall"><rect width="1" height="1"/></g></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(result.svg).toContain('data-nosvg-id="wall"');
    expect(result.svg).not.toContain("data-x");
  });
});

describe("sanitize — determinism and the single-path guarantee", () => {
  it("produces byte-identical output for identical input", () => {
    const input =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>x()</script><g onclick="y()"><rect width="1" height="1" fill="url(#g)"/></g><defs><linearGradient id="g"/></defs></svg>`;

    const first = sanitize(input);
    const second = sanitize(input);
    expect(first.svg).toBe(second.svg);
    expect(first.warnings).toEqual(second.warnings);
    expect(first.errors).toEqual(second.errors);
  });

  it("never relies on DOMPurify.removed for a security decision", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><script>evil()</script><rect onclick="evil()" width="1" height="1"/></svg>`);
    expect(result.svg).not.toContain("script");
    expect(result.svg).not.toContain("onclick");
    expect(result.svg).not.toContain("evil");
  });
});

describe("sanitize — reference warnings", () => {
  it("does not treat hex colors as missing references", () => {
    const result = sanitize(
      '<svg xmlns="http://www.w3.org/2000/svg" fill="#e11d48"><linearGradient id="g"><stop stop-color="#38bdf8"/></linearGradient><rect fill="url(#g)" width="1" height="1"/></svg>',
    );

    expect(result.warnings.filter((warning) => warning.code === "reference.missing")).toEqual([]);
  });

  it("still reports dangling url() and href fragments", () => {
    const result = sanitize('<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(#nope)" width="1" height="1"/><use href="#gone"/></svg>');
    const missing = result.warnings.filter((warning) => warning.code === "reference.missing").map((warning) => warning.message);

    expect(missing.some((message) => message.includes("#nope"))).toBe(true);
    expect(missing.some((message) => message.includes("#gone"))).toBe(true);
  });
});

describe("sanitize — embedded rasters", () => {
  it("keeps large embedded PNGs that exceed the generic attribute cap", () => {
    const payload = "A".repeat(50_000);

    const result = sanitize(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image width="1" height="1" style="image-rendering:optimizeSpeed" xlink:href="data:image/png;base64,${payload}"/></svg>`,
    );

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.svg).toContain(payload);
  });

  it("still caps long non-raster attribute values", () => {
    const result = sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" transform="${"translate(1 1) ".repeat(400)}"/></svg>`);

    expect(result.warnings.some((warning) => warning.message.includes("value too long"))).toBe(true);
  });
});
