import { Component, type ErrorInfo, type ReactNode } from "react";

import { Button } from "@/Views/Components/Ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/Views/Components/Ui/card";
import type { ErrorBoundaryProps } from "@/Views/Layouts/Interfaces/ErrorBoundaryProps";
import type { ErrorBoundaryState } from "@/Views/Layouts/Interfaces/ErrorBoundaryState";
import { i18n } from "@/Views/Translations";

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState>
{
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState
  {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void
  {
    console.error("[nosvg] uncaught render error", error, info.componentStack);
  }

  private static translate(key: string, fallback: string): string
  {
    if (!i18n.isInitialized) {
      return fallback;
    }

    return i18n.t(key, { defaultValue: fallback });
  }

  render(): ReactNode
  {
    if (this.state.error === null) {
      return this.props.children;
    }

    const error = this.state.error;

    return (
      <div className="grid h-dvh place-items-center p-6" data-testid="error-boundary">
        <Card className="w-full max-w-md border-destructive">
          <CardHeader>
            <CardTitle>{ErrorBoundary.translate("error:title", "Something went wrong")}</CardTitle>
            <CardDescription>
              {ErrorBoundary.translate("error:subtitle", "NoSVG hit an unrecoverable error. Restart the application.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {ErrorBoundary.translate("error:detail", "Error detail")}
            </p>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
              {error.message}
              {"\n"}
              {error.stack ?? ""}
            </pre>
          </CardContent>
          <div className="px-6">
            <Button variant="outline" onClick={() => window.location.reload()}>
              {ErrorBoundary.translate("error:reload", "Reload")}
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
