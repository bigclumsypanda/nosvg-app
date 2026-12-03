import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import { PI_MODEL_THINKING_LEVELS, PI_REASONING_BUDGET_FIELDS, PI_REASONING_DEFAULT_BUDGET_FIELD, PI_REASONING_DEFAULT_BUDGETS, PI_REASONING_DEFAULT_LEVELS } from "../Config/PiReasoningDefaults";
import type { ProviderModelReasoning } from "../Types/ProviderModelReasoning";
import type { ProviderReasoningBudgetField } from "../Types/ProviderReasoningBudgetField";
import type { ProviderReasoningMode } from "../Types/ProviderReasoningMode";
import type { ProviderReasoningSource } from "../Types/ProviderReasoningSource";

export class PiReasoningConfigFactory
{
  static none(): ProviderModelReasoning
  {
    return { mode: "none", budgetField: null, levels: [], budgets: null, source: "default" };
  }

  static effort(levels: readonly PiThinkingLevel[] = PI_REASONING_DEFAULT_LEVELS): ProviderModelReasoning
  {
    return { mode: "effort", budgetField: null, levels: [...levels], budgets: null, source: "default" };
  }

  static budget(field: ProviderReasoningBudgetField): ProviderModelReasoning
  {
    return { mode: "budget", budgetField: field, levels: [...PI_REASONING_DEFAULT_LEVELS], budgets: null, source: "default" };
  }

  static detected(config: ProviderModelReasoning): ProviderModelReasoning
  {
    return { ...config, source: "detected" };
  }

  static user(config: ProviderModelReasoning): ProviderModelReasoning
  {
    return { ...config, source: "user" };
  }

  static fromMode(mode: ProviderReasoningMode, field: ProviderReasoningBudgetField = PI_REASONING_DEFAULT_BUDGET_FIELD): ProviderModelReasoning
  {
    if (mode === "effort") {
      return PiReasoningConfigFactory.effort();
    }

    if (mode === "budget") {
      return PiReasoningConfigFactory.budget(field);
    }

    return PiReasoningConfigFactory.none();
  }

  static isReasoning(config: ProviderModelReasoning): boolean
  {
    return config.mode !== "none";
  }

  static budgets(config: ProviderModelReasoning): ThinkingBudgets | undefined
  {
    if (config.mode !== "budget") {
      return undefined;
    }

    return config.budgets ?? PI_REASONING_DEFAULT_BUDGETS;
  }

  static fromStored(record: Readonly<Record<string, unknown>>): ProviderModelReasoning
  {
    const mode = PiReasoningConfigFactory.storedMode(record["mode"]);

    if (mode === "none") {
      return PiReasoningConfigFactory.none();
    }

    const levels = PiReasoningConfigFactory.storedLevels(record["levels"]);

    return {
      mode,
      budgetField: mode === "budget" ? PiReasoningConfigFactory.storedBudgetField(record["budgetField"]) : null,
      levels: levels.length > 0 ? levels : [...PI_REASONING_DEFAULT_LEVELS],
      budgets: PiReasoningConfigFactory.storedBudgets(record["budgets"]),
      source: PiReasoningConfigFactory.storedSource(record["source"]),
    };
  }

  private static storedSource(value: unknown): ProviderReasoningSource
  {
    return value === "detected" || value === "user" ? value : "default";
  }

  private static storedMode(value: unknown): ProviderReasoningMode
  {
    return value === "effort" || value === "budget" ? value : "none";
  }

  private static storedLevels(value: unknown): readonly PiThinkingLevel[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    const levels: PiThinkingLevel[] = [];

    for (const entry of value) {
      if (PI_MODEL_THINKING_LEVELS.includes(entry as PiThinkingLevel) && !levels.includes(entry as PiThinkingLevel)) {
        levels.push(entry as PiThinkingLevel);
      }
    }

    return levels;
  }

  private static storedBudgetField(value: unknown): ProviderReasoningBudgetField | null
  {
    return PI_REASONING_BUDGET_FIELDS.find((field) => field === value) ?? null;
  }

  private static storedBudgets(value: unknown): ThinkingBudgets | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Readonly<Record<string, unknown>>;
    const budgets: ThinkingBudgets = {};

    for (const level of ["minimal", "low", "medium", "high"] as const) {
      const budget = record[level];

      if (typeof budget === "number" && Number.isSafeInteger(budget) && budget >= 0) {
        budgets[level] = budget;
      }
    }

    return Object.keys(budgets).length > 0 ? budgets : null;
  }
}
