import { NON_NEGATIVE_INTEGER, OPTIONAL_FRAME_ID, POSITIVE_NUMBER } from "../../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "../../Tools/AgentToolValidation";
import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";

export class VectorizationToolDefinitions
{
  private static readonly HANDLE = { type: "string", description: "Trace handle from trace_outlines (t1)." };

  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "trace_outlines",
        description:
          "Trace a picture's outlines as line art: its dark lines and the areas they enclose (kind: area, paper beneath the lines; shows: the color the picture has there, a hint) become regions in the picture's exact form — a labeled image and a scene graph of region ids (boxes in source pixels; on/over: what a region sits on or paints over; fit: a close circle, ellipse, rect or ring; same: a repeat). ends: where lines stop inside an area; closes: suggested segments that split an area there, to pass back as closes. Give file or layerId. Keep the traced form unless the user asks to change it.",
        inputSchema: AgentToolValidation.objectSchema({
          file: { type: "string", description: "Project file id or name." },
          layerId: { type: "string", description: "Layer with an embedded picture." },
          frameId: OPTIONAL_FRAME_ID,
          closes: {
            type: "array",
            maxItems: VECTORIZATION_LIMITS.maxCloses,
            items: { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4 },
            description:
              "Segments [x1, y1, x2, y2] in source pixels that close a part whose lines open into another (across the top of a leg, from one line end to the other), so it becomes an area of its own. Invisible: they only split areas.",
          },
        }),
        validateFields: (input) => VectorizationToolDefinitions.checkSource(input) ?? VectorizationToolDefinitions.checkCloses(input["closes"]),
      }),
      AgentToolValidation.defineReadTool({
        name: "get_trace_regions",
        description:
          "List regions of a trace: those sitting on one region (within), those in a box (source pixels, as the labeled image shows them), at least minArea percent, or a page of all; marks: true adds a zoomed labeled image of that region or box.",
        inputSchema: AgentToolValidation.objectSchema({
          handle: VectorizationToolDefinitions.HANDLE,
          within: { type: "string", description: "Region id whose enclosed regions to list." },
          box: { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4, description: "[x, y, width, height] in source pixels: only regions whose box meets it (the legs, a hand)." },
          minArea: { type: "number", minimum: 0, description: "Only regions covering at least this percent of the picture." },
          offset: NON_NEGATIVE_INTEGER,
          limit: { type: "integer", minimum: 1, maximum: VECTORIZATION_LIMITS.pageMax },
          marks: { type: "boolean" },
        }, ["handle"]),
        validateFields: (input) =>
          VectorizationToolDefinitions.checkHandle(input) ?? AgentToolValidation.optionalNonEmptyString(input, "within") ?? VectorizationToolDefinitions.checkBox(input["box"]),
      }),
      AgentToolValidation.defineTool({
        name: "import_trace",
        description:
          "Turn a trace into layers that keep the picture's exact outlines: each group (named by meaning, nested with parent) becomes a layer of its regions with color parameters, in frame coordinates; fill colors the group's areas of its main color (others stay paper), and lines no group names are split among the groups so each part keeps a closed outline. rest says what happens to regions no group names (default: an \"Other\" layer). Lands in the traced layer's place, or centered in the frame. Returns each layer's box and center and the import's SSIM.",
        inputSchema: AgentToolValidation.objectSchema({
          handle: VectorizationToolDefinitions.HANDLE,
          groups: {
            type: "array",
            minItems: 1,
            items: AgentToolValidation.objectSchema({
              name: { type: "string", description: "Layer name in English." },
              regions: { type: "array", items: { type: "string" }, description: "Region ids; empty for a group that only holds nested groups." },
              parent: { type: "string", description: "Name of the group this one nests in." },
              shapes: { type: "string", enum: ["fit"], description: "Draw regions that have a fit as that circle, ellipse, rect or ring." },
              simplify: { ...POSITIVE_NUMBER, description: "Refit outlines with fewer nodes, within this distance in frame units (1-3)." },
              fill: {
                type: "string",
                description:
                  "Color (#rrggbb) for the group's areas of its main color (the color its largest area shows, and those close to it); its lines keep theirs, and its other areas stay paper.",
              },
            }, ["name", "regions"]),
          },
          rest: { type: "string", enum: ["group", "keep", "drop"] },
          overlaps: { type: "string", enum: ["keep", "cut"], description: "cut: draw a grouping paint order refuses, cutting covered parts away." },
          frameId: { type: "string", description: "Frame to import into. Required when the turn context has no default frame." },
          parentId: { type: "string", description: "Layer to import into. Omit for the frame root." },
          name: { type: "string", description: "Name of the layer holding the import, in English." },
          placement: AgentToolValidation.objectSchema({
            x: { type: "number" },
            y: { type: "number" },
            width: POSITIVE_NUMBER,
            height: POSITIVE_NUMBER,
            fit: { type: "string", enum: ["contain", "cover"] },
          }),
        }, ["handle", "groups"]),
        validateFields: (input) =>
          AgentToolValidation.checkMutationBase(input) ?? VectorizationToolDefinitions.checkHandle(input) ?? VectorizationToolDefinitions.checkGroups(input)
            ?? VectorizationToolDefinitions.checkPlacement(input),
      }),
      AgentToolValidation.defineReadTool({
        name: "compare_with_source",
        description:
          "Score layers against the traced picture, placed where the trace was imported: the import by default, or layerIds (any layers, such as redrawn ones). A new trace of an already imported picture (after a restart) scores that import in the frame. Only the scored layers are rendered. Returns SSIM next to the plain import's (more than 0.02 lower is a regression), the worst regions (iou: share of the region the render covers in its color, above 0.9 is good) and per-layer scores; heatmap: true adds an image of where they differ.",
        inputSchema: AgentToolValidation.objectSchema({
          handle: VectorizationToolDefinitions.HANDLE,
          frameId: OPTIONAL_FRAME_ID,
          layerIds: { type: "array", items: { type: "string" }, description: "Layers to score; defaults to the import of this handle." },
          heatmap: { type: "boolean" },
        }, ["handle"]),
        validateFields: (input) => VectorizationToolDefinitions.checkHandle(input),
      }),
    ];
  }

  private static checkSource(input: Record<string, unknown>): string | null
  {
    const file = AgentToolValidation.nonEmptyString(input["file"]);
    const layer = AgentToolValidation.nonEmptyString(input["layerId"]);

    return file === layer ? "give exactly one of file (a project picture) or layerId (a layer with an embedded picture)" : null;
  }

  private static checkCloses(closes: unknown): string | null
  {
    const segment = (value: unknown): boolean => Array.isArray(value) && value.length === 4 && value.every((entry) => typeof entry === "number" && Number.isFinite(entry));
    const valid = Array.isArray(closes) && closes.length <= VECTORIZATION_LIMITS.maxCloses && closes.every(segment);

    return closes === undefined || valid ? null : `closes lists up to ${VECTORIZATION_LIMITS.maxCloses} segments [x1, y1, x2, y2] in source pixels`;
  }

  private static checkHandle(input: Record<string, unknown>): string | null
  {
    return AgentToolValidation.nonEmptyString(input["handle"]) ? null : "handle must be the trace handle from trace_outlines";
  }

  private static checkGroups(input: Record<string, unknown>): string | null
  {
    const groups = input["groups"];

    if (!Array.isArray(groups) || groups.length === 0) {
      return "groups must list at least one group";
    }

    for (const group of groups as unknown[]) {
      const record = AgentToolValidation.isRecord(group) ? group : null;
      const regions = record?.["regions"];
      const named = record !== null && AgentToolValidation.nonEmptyString(record["name"]);
      const container = record !== null && (groups as unknown[]).some((other) => AgentToolValidation.isRecord(other) && other["parent"] === record["name"]);
      const listed = Array.isArray(regions) && (regions.length > 0 || container) && regions.every((id) => AgentToolValidation.nonEmptyString(id));
      const parentOk = record?.["parent"] === undefined || AgentToolValidation.nonEmptyString(record["parent"]);
      const simplify = record?.["simplify"];
      const optionsOk = (record?.["shapes"] === undefined || record["shapes"] === "fit") && (simplify === undefined || (typeof simplify === "number" && Number.isFinite(simplify) && simplify > 0));

      if (!named || !listed || !parentOk) {
        return "each group needs a name and region ids (none only for a group other groups nest in), and parent, if given, is a group name";
      }

      if (!optionsOk) {
        return 'a group\'s shapes is "fit" and its simplify a positive number';
      }

      if (record["fill"] !== undefined && (typeof record["fill"] !== "string" || !/^#[0-9a-f]{6}$/iu.test(record["fill"]))) {
        return "a group's fill is a color like #e8891a";
      }
    }

    return null;
  }

  private static checkBox(box: unknown): string | null
  {
    const valid = Array.isArray(box) && box.length === 4 && box.every((value) => typeof value === "number" && Number.isFinite(value)) && (box[2] as number) > 0 && (box[3] as number) > 0;

    return box === undefined || valid ? null : "box is [x, y, width, height] in source pixels, with a positive width and height";
  }

  private static checkPlacement(input: Record<string, unknown>): string | null
  {
    const placement = input["placement"];

    if (placement === undefined) {
      return AgentToolValidation.optionalNonEmptyString(input, "parentId") ?? AgentToolValidation.optionalNonEmptyString(input, "name");
    }

    if (!AgentToolValidation.isRecord(placement)) {
      return "placement is a box {x, y, width, height} or {fit}";
    }

    const box = ["x", "y", "width", "height"].filter((field) => placement[field] !== undefined);
    const finite = box.every((field) => typeof placement[field] === "number" && Number.isFinite(placement[field]));

    if ((box.length !== 0 && box.length !== 4) || !finite) {
      return "placement needs all of x, y, width and height as numbers, or only fit";
    }

    return null;
  }
}
