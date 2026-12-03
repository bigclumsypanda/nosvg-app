import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import type { ParameterValueStatusProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterValueStatusProps";
import { ParameterValuePresenter } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterValuePresenter";

export function ParameterValueStatus({ model, error, onReset }: ParameterValueStatusProps)
{
  const { t } = useTranslation("editor");
  const hasReset = (model.mixed || model.invalid) && !model.broken && !model.locked;
  let message: string | null | undefined = error ?? model.error;

  if (model.broken) {
    message = t("inspector.parametersBindingError");
  } else if (model.locked) {
    message = t("inspector.parametersLocked");
  }

  const hasMessage = message !== null && message !== undefined;
  let messageNode = <span />;

  if (hasMessage) {
    messageNode = (
      <p
        id={`${ParameterValuePresenter.inputId(model)}-error`}
        aria-live="polite"
        className="min-w-0 text-xs text-destructive"
        role="alert"
      >
        {message}
      </p>
    );
  }

  if (!hasMessage && !hasReset) {
    return null;
  }

  return (
    <div className="flex items-start justify-between gap-2">
      {messageNode}
      {hasReset && (
        <Button className="shrink-0" size="sm" type="button" variant="ghost" onClick={onReset}>
          {t("inspector.parametersReset")}
        </Button>
      )}
    </div>
  );
}
