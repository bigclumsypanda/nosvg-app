import type { ProviderDiagnosticEvent } from "@/Application/Providers/Interfaces/ProviderDiagnosticEvent";

import { DEFAULT_STRUCTURED_LOGGER_MAX_ENTRIES } from "../Config/StructuredLoggerConfig";
import type { StructuredLogEntry } from "../Interfaces/StructuredLogEntry";
import type { StructuredLogger } from "../Interfaces/StructuredLogger";
import type { StructuredLoggerOptions } from "../Interfaces/StructuredLoggerOptions";
import type { DiagnosticLogLevel } from "../Types/DiagnosticLogLevel";
import { DiagnosticValueSanitizer } from "./DiagnosticValueSanitizer";

export class StructuredLoggerFactory
{
  static readonly applicationLogger: StructuredLogger = StructuredLoggerFactory.create({
    emitToConsole: import.meta.env.PROD,
  });

  static create(options: StructuredLoggerOptions = {}): StructuredLogger
  {
    const entries: StructuredLogEntry[] = [];
    const secrets = options.secrets ?? [];
    const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_STRUCTURED_LOGGER_MAX_ENTRIES);
    const now = options.now ?? (() => new Date().toISOString());

    const recordEntry = (level: DiagnosticLogLevel, event: string, data: Readonly<Record<string, unknown>> = {}): void => {
      const entry: StructuredLogEntry = {
        timestamp: now(),
        level,
        event,
        data: DiagnosticValueSanitizer.sanitize(data, secrets) as Readonly<Record<string, unknown>>,
      };

      entries.push(entry);

      if (entries.length > maxEntries) {
        entries.splice(0, entries.length - maxEntries);
      }

      if (options.emitToConsole === true) {
        StructuredLoggerFactory.consoleMethod(level)(`[nosvg] ${JSON.stringify(entry)}`);
      }
    };

    return {
      get entries()
      {
        return entries;
      },
      log(level, event, data)
      {
        recordEntry(level, event, data);
      },
      error(event, error, data)
      {
        recordEntry("error", event, { ...data, error: DiagnosticValueSanitizer.sanitizeError(error, secrets) });
      },
      record(event: ProviderDiagnosticEvent)
      {
        recordEntry(event.type === "error" ? "error" : "info", `provider.${event.type}`, event as unknown as Readonly<Record<string, unknown>>);
      },
      clear()
      {
        entries.length = 0;
      },
    };
  }

  private static consoleMethod(level: DiagnosticLogLevel): (...args: unknown[]) => void
  {
    if (level === "error") {
      return console.error;
    }

    if (level === "warn") {
      return console.warn;
    }

    if (level === "debug") {
      return console.debug;
    }

    return console.info;
  }
}
