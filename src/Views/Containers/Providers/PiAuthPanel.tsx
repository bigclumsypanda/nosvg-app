import { ExternalLink } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import type { PiAuthSessionSnapshot } from "@/Views/Models/Providers/Interfaces/PiAuthSessionSnapshot";

export interface PiAuthPanelProps
{
  readonly snapshot: PiAuthSessionSnapshot;
  readonly onSubmit: (value: string) => void;
  readonly onClose: () => void;
  readonly keyUrl?: string | undefined;
}

const EXTERNAL_LINK_PROPS = { target: "_blank", rel: "noreferrer" } as const;

export function PiAuthPanel({ snapshot, onSubmit, onClose, keyUrl }: PiAuthPanelProps)
{
  const { t } = useTranslation("settings");
  const [value, setValue] = useState("");
  const prompt = snapshot.prompt;
  const finished = snapshot.outcome !== null;

  useEffect(() => {
    setValue(prompt?.type === "select" ? prompt.options[0]?.id ?? "" : "");
  }, [prompt]);

  const renderPromptControl = (): ReactNode => {
    if (prompt === null) {
      return null;
    }

    if (prompt.type === "select") {
      return (
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger className="min-w-0 flex-1" data-testid="pi-auth-select" id="pi-auth-prompt" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
            {prompt.options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    }

    const placeholder = prompt.type === "manual-code" ? t("provider.auth.manualCodePlaceholder") : prompt.placeholder;

    return (
      <Input
        autoFocus
        autoComplete="off"
        className="min-w-0 flex-1"
        data-testid="pi-auth-input"
        id="pi-auth-prompt"
        placeholder={placeholder}
        type={prompt.type === "secret" ? "password" : "text"}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    );
  };

  const renderOutcome = (): ReactNode => {
    const outcome = snapshot.outcome;

    switch (outcome?.status) {
      case "completed":
        return <p className="mr-auto text-muted-foreground" role="status">{t("provider.auth.completed")}</p>;

      case "cancelled":
        return <p className="mr-auto text-muted-foreground" role="status">{t("provider.auth.cancelled")}</p>;

      case "unsupported":
        return <p className="mr-auto text-destructive" role="alert">{t("provider.auth.unsupported")}</p>;

      case "failed":
        return <p className="mr-auto text-destructive" role="alert">{outcome.message}</p>;

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-2 border-t bg-muted/30 px-3 py-2.5 text-xs" data-testid="pi-auth-panel">
      {snapshot.events.map((event, index) => {
        if (event.type === "info") {
          return <p key={index}>{event.message}</p>;
        }

        if (event.type === "progress") {
          return <p key={index} className="text-muted-foreground">{event.message}</p>;
        }

        if (event.type === "auth-url") {
          return (
            <div key={index} className="flex flex-col gap-1">
              <p>{event.instructions ?? t("provider.auth.openBrowser")}</p>
              <a className="break-all text-primary underline" href={event.url} {...EXTERNAL_LINK_PROPS}>{event.url}</a>
            </div>
          );
        }

        return (
          <div key={index} className="flex flex-col gap-1">
            <p>{t("provider.auth.deviceCode", { code: event.userCode })}</p>
            <a className="break-all text-primary underline" href={event.verificationUri} {...EXTERNAL_LINK_PROPS}>{event.verificationUri}</a>
          </div>
        );
      })}

      {prompt !== null && (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(value);
          }}
        >
          <div className="flex items-baseline gap-2">
            <label className="mr-auto text-xs font-medium" htmlFor="pi-auth-prompt">
              {prompt.type === "manual-code" ? t("provider.auth.manualCodePrompt") : prompt.message}
            </label>
            {prompt.type === "secret" && keyUrl !== undefined && (
              <a className="flex items-center gap-1 text-primary underline-offset-2 hover:underline" href={keyUrl} {...EXTERNAL_LINK_PROPS}>
                {t("provider.form.getKey")}
                <ExternalLink aria-hidden="true" className="size-3" />
              </a>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {renderPromptControl()}
            <Button className="h-7 px-2 text-xs" size="sm" type="button" variant="ghost" onClick={onClose}>
              {t("provider.auth.cancel")}
            </Button>
            <Button className="h-7 px-2.5 text-xs" disabled={value.trim() === ""} size="sm" type="submit">
              {prompt.type === "secret" ? t("provider.auth.saveKey") : t("provider.auth.submit")}
            </Button>
          </div>
        </form>
      )}

      {prompt === null && !finished && (
        <div className="flex items-center gap-2">
          <p className="mr-auto text-muted-foreground" role="status">{t("provider.auth.waiting")}</p>
          <Button className="h-7 px-2 text-xs" size="sm" type="button" variant="ghost" onClick={onClose}>
            {t("provider.auth.cancel")}
          </Button>
        </div>
      )}

      {finished && (
        <div className="flex items-center gap-2">
          {renderOutcome()}
          <Button className="h-7 px-2 text-xs" size="sm" type="button" variant="outline" onClick={onClose}>
            {t("provider.auth.close")}
          </Button>
        </div>
      )}
    </div>
  );
}
