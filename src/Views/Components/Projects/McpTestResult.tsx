import { useTranslation } from "react-i18next";

import type { McpConnectionTestResult } from "@/Application/Mcp/Interfaces/McpConnectionTestResult";
import { McpIssueTranslation } from "../../Models/Projects/McpIssueTranslation";

export function McpTestResult({ result }: { readonly result: McpConnectionTestResult })
{
  const { t } = useTranslation();

  if (!result.ok) {
    return (
      <p role="alert" className="text-xs text-destructive">
        {t("project:mcp.testFailure")}
        {result.message !== null && `: ${result.message}`}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      <p>
        {t("project:mcp.testSuccess", {
          server: result.serverName ?? t("project:mcp.unknownServer"),
          version: result.serverVersion ?? "?",
          protocol: result.protocolVersion ?? "?",
        })}
      </p>
      <p>
        {t("project:mcp.toolCounts", {
          discovered: result.toolCount,
          registered: result.registeredToolCount,
        })}
      </p>
      {result.issues.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {result.issues.map((issue) => (
            <li key={`${issue.toolName}-${issue.code}`} className="text-destructive">
              {issue.toolName}: {t(McpIssueTranslation.toolKey(issue.code))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
