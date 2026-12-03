import { OPTIONAL_COORD, OPTIONAL_DIMENSION, OPTIONAL_STRING, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class FrameMutationToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "create_frame",
        description: "Create a new frame (a separate canvas) in the current pack. Omitted width/height use the project's new-frame size. The app places it without overlaps; x/y are only a hint.",
        inputSchema: AgentToolValidation.objectSchema({
          name: OPTIONAL_STRING,
          width: OPTIONAL_DIMENSION,
          height: OPTIONAL_DIMENSION,
          x: OPTIONAL_COORD,
          y: OPTIONAL_COORD,
        }),
        validateFields: (input) =>
          FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkName(input)
            ?? FrameMutationToolDefinitions.checkDimensions(input),
      }),
      AgentToolValidation.defineTool({
        name: "rename_frame",
        description: "Rename a frame. Its id stays the same.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: STRING,
          name: STRING,
        }, ["frameId", "name"]),
        validateFields: (input) =>
          FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkFrameId(input)
            ?? FrameMutationToolDefinitions.checkRequiredName(input),
      }),
      AgentToolValidation.defineTool({
        name: "move_frame",
        description: "Move a frame on the pack board. Overlapping frames are pushed aside automatically.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: STRING,
          x: { type: "number", minimum: -1000000, maximum: 1000000 },
          y: { type: "number", minimum: -1000000, maximum: 1000000 },
        }, ["frameId", "x", "y"]),
        validateFields: (input) =>
          FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkFrameId(input)
            ?? FrameMutationToolDefinitions.checkCoord(input, "x")
            ?? FrameMutationToolDefinitions.checkCoord(input, "y"),
      }),
      AgentToolValidation.defineTool({
        name: "resize_frame",
        description: "Change a frame's canvas size. Artwork is not scaled.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: STRING,
          width: { type: "number", minimum: 8, maximum: 16384 },
          height: { type: "number", minimum: 8, maximum: 16384 },
          edge: {
            type: "string",
            enum: ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"],
          },
        }, ["frameId", "width", "height"]),
        validateFields: (input) =>
          FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkFrameId(input)
            ?? FrameMutationToolDefinitions.checkSize(input, "width")
            ?? FrameMutationToolDefinitions.checkSize(input, "height"),
      }),
      AgentToolValidation.defineTool({
        name: "set_frame_background",
        description: 'Set a frame background: mode "solid" with color "#RRGGBB", or mode "transparent".',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: STRING,
          mode: { type: "string", enum: ["solid", "transparent"] },
          color: OPTIONAL_STRING,
        }, ["frameId", "mode"]),
        validateFields: (input) => {
          const base = FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkFrameId(input);

          if (base !== null) {
            return base;
          }

          if (input["mode"] !== "solid" && input["mode"] !== "transparent") {
            return "mode must be 'solid' or 'transparent'";
          }

          if (input["mode"] === "solid" && !AgentToolValidation.nonEmptyString(input["color"])) {
            return "color is required for solid backgrounds";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "delete_frame",
        description: "Delete a frame and its artwork. Only do this when the user asks.",
        hints: { destructive: true },
        inputSchema: AgentToolValidation.objectSchema({
          frameId: STRING,
        }, ["frameId"]),
        validateFields: (input) =>
          FrameMutationToolDefinitions.checkBase(input)
            ?? FrameMutationToolDefinitions.checkFrameId(input),
      }),
    ];
  }

  private static checkBase(input: Record<string, unknown>): string | null
  {
    return AgentToolValidation.checkMutationBase(input);
  }

  private static checkFrameId(input: Record<string, unknown>): string | null
  {
    if (!AgentToolValidation.nonEmptyString(input["frameId"])) {
      return "frameId must be a non-empty string";
    }

    return null;
  }

  private static checkName(input: Record<string, unknown>): string | null
  {
    const name = input["name"];

    if (name === undefined) {
      return null;
    }

    if (typeof name !== "string" || name.trim().length === 0 || name.length > 128) {
      return "name must be 1..128 characters";
    }

    return null;
  }

  private static checkRequiredName(input: Record<string, unknown>): string | null
  {
    const name = input["name"];

    if (typeof name !== "string" || name.trim().length === 0 || name.length > 128) {
      return "name must be 1..128 characters";
    }

    return null;
  }

  private static checkDimensions(input: Record<string, unknown>): string | null
  {
    for (const field of ["width", "height"] as const) {
      const value = input[field];

      if (value === undefined) {
        continue;
      }

      if (typeof value !== "number" || !Number.isFinite(value) || value < 8 || value > 16384) {
        return `${field} must be a number between 8 and 16384`;
      }
    }

    for (const field of ["x", "y"] as const) {
      const error = FrameMutationToolDefinitions.checkCoord(input, field);

      if (error !== null) {
        return error;
      }
    }

    return FrameMutationToolDefinitions.checkPosition(input);
  }

  private static checkCoord(input: Record<string, unknown>, field: string): string | null
  {
    const value = input[field];

    if (value === undefined) {
      return null;
    }

    if (typeof value !== "number" || !Number.isFinite(value) || value < -1000000 || value > 1000000) {
      return `${field} must be a finite number within +-1000000`;
    }

    return null;
  }

  private static checkSize(input: Record<string, unknown>, field: string): string | null
  {
    const value = input[field];

    if (typeof value !== "number" || !Number.isFinite(value) || value < 8 || value > 16384) {
      return `${field} must be a number between 8 and 16384`;
    }

    return null;
  }

  private static checkPosition(input: Record<string, unknown>): string | null
  {
    const position = input["position"];

    if (position === undefined) {
      return null;
    }

    if (typeof position !== "number" || !Number.isSafeInteger(position) || position < 0) {
      return "position must be a non-negative integer";
    }

    return null;
  }
}
