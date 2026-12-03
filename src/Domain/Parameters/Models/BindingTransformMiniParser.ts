import { TRANSFORM_COMPONENT_NAMES, TRANSFORM_COMPONENT_PATTERN } from "../Config/BindingTransformConfig";
import type { TransformComponent } from "../Interfaces/TransformComponent";
import { ParameterIssueFactory } from "./ParameterIssueFactory";
import { ParameterValidationError } from "./ParameterValidationError";

export class BindingTransformMiniParser
{
  static parse(value: string): TransformComponent[]
  {
    if (value.trim() === "") {
      return [];
    }

    const components: TransformComponent[] = [];
    const pattern = new RegExp(TRANSFORM_COMPONENT_PATTERN.source, "g");
    let consumed = "";
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(value)) !== null) {
      consumed += match[0];
      const name = match[1]!;
      const values = match[2]!.trim().split(/[ ,]+/).filter(Boolean).map(Number);

      BindingTransformMiniParser.assertSupported(name);
      BindingTransformMiniParser.assertArity(name, values);

      if (name === "translate" && values.length === 1) {
        values.push(0);
      }

      if (name === "scale" && values.length === 1) {
        values.push(values[0]!);
      }

      const componentName: TransformComponent["name"] = name === "translate" || name === "scale" || name === "rotate" ? name : "rotate";
      components.push({ name: componentName, values });
    }

    if (consumed.replace(/\s/g, "") !== value.replace(/\s/g, "")) {
      throw new ParameterValidationError("transform contains unsupported syntax", [
        ParameterIssueFactory.create("binding.rule", "transform syntax is not in the supported declarative subset", "invalid_binding"),
      ]);
    }

    return components;
  }

  static update(current: string | undefined, rule: string, value: number): string
  {
    const components = BindingTransformMiniParser.parse(current ?? "");
    const component = components.find((entry) => entry.name === BindingTransformMiniParser.name(rule));

    if (component === undefined) {
      const isTranslateRule = rule.startsWith("translate");
      const isScaleRule = rule.startsWith("scale");
      let values: number[];

      if (isTranslateRule) {
        values = [0, 0];
      } else if (isScaleRule) {
        values = [1, 1];
      } else {
        values = [0];
      }

      components.push({
        name: BindingTransformMiniParser.name(rule),
        values,
      });
    }

    const target = components.find((entry) => entry.name === BindingTransformMiniParser.name(rule))!;

    if (rule === "translate-x") {
      target.values[0] = value;
    }

    if (rule === "translate-y") {
      target.values[1] = value;
    }

    if (rule === "scale-x") {
      target.values[0] = value;
    }

    if (rule === "scale-y") {
      target.values[1] = value;
    }

    if (rule === "rotate") {
      target.values[0] = value;
    }

    return components.map((entry) => `${entry.name}(${entry.values.join(" ")})`).join(" ");
  }

  static name(rule: string): TransformComponent["name"]
  {
    if (rule.startsWith("translate")) {
      return "translate";
    }

    if (rule.startsWith("scale")) {
      return "scale";
    }

    return "rotate";
  }

  private static assertSupported(name: string): void
  {
    if (!TRANSFORM_COMPONENT_NAMES.includes(name as (typeof TRANSFORM_COMPONENT_NAMES)[number])) {
      throw new ParameterValidationError("transform contains an unsupported component", [
        ParameterIssueFactory.create("binding.rule", `unsupported transform component '${name}'`, "invalid_binding"),
      ]);
    }
  }

  private static assertArity(name: string, values: readonly number[]): void
  {
    if (values.some((entry) => !Number.isFinite(entry))) {
      throw new ParameterValidationError("transform contains a non-numeric component", [
        ParameterIssueFactory.create("binding.rule", "transform components must be finite numbers", "invalid_binding"),
      ]);
    }

    if (name === "translate" && (values.length < 1 || values.length > 2)) {
      throw new ParameterValidationError("transform translate arity is invalid", [
        ParameterIssueFactory.create("binding.rule", "translate accepts one or two numeric values", "invalid_binding"),
      ]);
    }

    if (name === "scale" && (values.length < 1 || values.length > 2)) {
      throw new ParameterValidationError("transform scale arity is invalid", [
        ParameterIssueFactory.create("binding.rule", "scale accepts one or two numeric values", "invalid_binding"),
      ]);
    }

    if (name === "rotate" && values.length !== 1 && values.length !== 3) {
      throw new ParameterValidationError("transform rotate arity is invalid", [
        ParameterIssueFactory.create("binding.rule", "rotate accepts an angle and an optional pivot", "invalid_binding"),
      ]);
    }
  }
}
