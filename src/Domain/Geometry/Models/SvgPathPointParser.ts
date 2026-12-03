import { COMMAND_LETTER_PATTERN, NUMBER_TOKEN_PATTERN, PATH_TOKEN_PATTERN } from "../Config/SvgPathPatterns";
import type { Point } from "../Interfaces/Point";

export class SvgPathPointParser
{
  static parsePointList(value: string): Point[]
  {
    const numbers = SvgPathPointParser.parseLooseNumbers(value);
    const points: Point[] = [];

    for (let index = 0; index + 1 < numbers.length; index += 2) {
      points.push({ x: numbers[index]!, y: numbers[index + 1]! });
    }

    return points;
  }

  static parsePathPoints(value: string): Point[]
  {
    const tokens = value.match(PATH_TOKEN_PATTERN) ?? [];
    const points: Point[] = [];
    let index = 0;
    let command = "";
    let current: Point = { x: 0, y: 0 };
    let start: Point = current;

    const takeNumber = (): number | null => {
      const token = tokens[index];

      if (token === undefined || COMMAND_LETTER_PATTERN.test(token)) {
        return null;
      }

      index += 1;

      return Number(token);
    };

    const add = (next: Point): void => {
      points.push(next);
      current = next;
    };

    while (index < tokens.length) {
      if (COMMAND_LETTER_PATTERN.test(tokens[index]!)) {
        command = tokens[index++]!;
      }

      if (command === "") {
        return [];
      }

      const relative = command === command.toLowerCase();
      const upper = command.toUpperCase();

      if (upper === "Z") {
        add(start);
        command = "";
        continue;
      }

      const required = SvgPathPointParser.argumentCount(upper);

      if (required === undefined) {
        return [];
      }

      const values: number[] = [];

      for (let count = 0; count < required; count += 1) {
        const number = takeNumber();

        if (number === null || !Number.isFinite(number)) {
          return [];
        }

        values.push(number);
      }

      const consumed = SvgPathPointParser.applyCommand(upper, values, relative, points, current, start, command);

      if (consumed === null) {
        return [];
      }

      current = consumed.current;
      start = consumed.start;
      command = consumed.command;
    }

    return points;
  }

  private static applyCommand(
    upper: string,
    values: readonly number[],
    relative: boolean,
    points: Point[],
    current: Point,
    start: Point,
    command: string,
  ): { current: Point; start: Point; command: string } | null
  {
    const relativePoint = (x: number, y: number): Point => relative ? { x: current.x + x, y: current.y + y } : { x, y };

    switch (upper) {
      case "M": {
        const next = relativePoint(values[0]!, values[1]!);
        points.push(next);

        return { current: next, start: next, command: relative ? "l" : "L" };
      }

      case "L": {
        const next = relativePoint(values[0]!, values[1]!);
        points.push(next);

        return { current: next, start, command };
      }

      case "H": {
        const next = { x: relative ? current.x + values[0]! : values[0]!, y: current.y };
        points.push(next);

        return { current: next, start, command };
      }

      case "V": {
        const next = { x: current.x, y: relative ? current.y + values[0]! : values[0]! };
        points.push(next);

        return { current: next, start, command };
      }

      case "C": {
        points.push(relativePoint(values[0]!, values[1]!), relativePoint(values[2]!, values[3]!));
        const next = relativePoint(values[4]!, values[5]!);
        points.push(next);

        return { current: next, start, command };
      }

      // "S" keeps its own arm: grouped labels cannot satisfy both `no-fallthrough` and the blank-line rule.
      case "S": {
        points.push(relativePoint(values[0]!, values[1]!));
        const next = relativePoint(values[2]!, values[3]!);
        points.push(next);

        return { current: next, start, command };
      }

      case "Q": {
        points.push(relativePoint(values[0]!, values[1]!));
        const next = relativePoint(values[2]!, values[3]!);
        points.push(next);

        return { current: next, start, command };
      }

      case "T": {
        const next = relativePoint(values[0]!, values[1]!);
        points.push(next);

        return { current: next, start, command };
      }

      case "A": {
        const endpoint = relativePoint(values[5]!, values[6]!);
        const radiusX = Math.abs(values[0]!);
        const radiusY = Math.abs(values[1]!);

        points.push({ x: current.x - radiusX, y: current.y - radiusY }, { x: current.x + radiusX, y: current.y + radiusY }, { x: endpoint.x - radiusX, y: endpoint.y - radiusY }, {
          x: endpoint.x + radiusX,
          y: endpoint.y + radiusY,
        });

        points.push(endpoint);

        return { current: endpoint, start, command };
      }

      default:
        return null;
    }
  }

  private static argumentCount(command: string): number | undefined
  {
    switch (command) {
      case "M":
      case "L":
      case "T":
        return 2;

      case "H":
      case "V":
        return 1;

      case "C":
        return 6;

      case "S":
      case "Q":
        return 4;

      case "A":
        return 7;

      default:
        return undefined;
    }
  }

  private static parseLooseNumbers(value: string): number[]
  {
    const tokens = value.match(NUMBER_TOKEN_PATTERN) ?? [];

    return tokens.map(Number).filter(Number.isFinite);
  }
}
