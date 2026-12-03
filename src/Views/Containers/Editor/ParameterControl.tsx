import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ParameterValueCoercion } from "@/Domain/Parameters/Models/ParameterValueCoercion";
import { ParameterEditor } from "@/Views/Components/Editor/ParameterEditor";
import { ParameterValueStatus } from "@/Views/Components/Editor/ParameterValueStatus";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { INSPECTOR_EDIT_OWNER_ATTRIBUTE } from "../../Models/Editor/Inspector/Config/InspectorEditConfig";
import { INSPECTOR_PROPERTY_ROW } from "../../Models/Editor/Inspector/Config/InspectorPropertyGrid";
import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";
import type { ParameterControlProps } from "../../Models/Editor/SemanticParameters/Interfaces/ParameterControlProps";
import { ParameterOperations } from "../../Models/Editor/SemanticParameters/Models/ParameterOperations";
import { ParameterValuePresenter } from "../../Models/Editor/SemanticParameters/Models/ParameterValuePresenter";

export function ParameterControl({ session, model, selectionKey }: ParameterControlProps)
{
  const { t } = useTranslation("editor");
  // Sliders are not native controls: the edit lock's disabled fieldset does not reach them.
  const { locked } = useEditLock();
  const coordinator = InspectorEditCoordinator.for(session.engine);
  const ownerKey = `${selectionKey}:${model.key}`;
  const label = `Inspector ${model.parameter.name}`;
  const currentDisplay = ParameterValuePresenter.display(model);
  const [draft, setDraft] = useState(currentDisplay);
  const [error, setError] = useState<string | null>(null);
  const editingRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const typing = editingRef.current && rootRef.current?.contains(document.activeElement) === true;

    if (!coordinator.isEditing(ownerKey) && !typing) {
      editingRef.current = false;
      setDraft(currentDisplay);
    }
  }, [coordinator, currentDisplay, ownerKey]);

  useEffect(() => () => {
    coordinator.commit(ownerKey);
  }, [coordinator, ownerKey]);

  const operationsFor = (rawValue: unknown) => ParameterOperations.create(model.sources, ParameterValueCoercion.coerce(model.parameter, rawValue));

  const finish = (finalValue?: unknown): void => {
    if (finalValue !== undefined) {
      preview(finalValue, true);
    }

    editingRef.current = false;
    const failure = coordinator.commit(ownerKey);

    if (failure !== null) {
      setError(failure);
      setDraft(currentDisplay);
    }
  };

  const preview = (rawValue: unknown, reportErrors: boolean): boolean => {
    try {
      coordinator.preview({ ownerKey, label, operations: operationsFor(rawValue) });
      setError(null);

      return true;
    } catch (reason) {
      if (reportErrors) {
        setError(ParameterValuePresenter.errorMessage(reason, t("inspector.parametersInvalidValue")));
      }

      return false;
    }
  };

  const submit = (rawValue: unknown): void => {
    try {
      coordinator.submit({ label, operations: operationsFor(rawValue) });
      setError(null);
    } catch (reason) {
      setError(ParameterValuePresenter.errorMessage(reason, t("inspector.parametersInvalidValue")));
    }
  };

  const changeDraft = (text: string): void => {
    editingRef.current = true;
    setDraft(text);
    preview(text, false);
  };

  const commitDraft = (): void => {
    if (!editingRef.current) {
      return;
    }

    if (model.mixed && draft.trim() === "") {
      cancelDraft();

      return;
    }

    if (!preview(draft, true)) {
      coordinator.cancel(ownerKey);
      editingRef.current = false;
      setDraft(currentDisplay);

      return;
    }

    finish();
  };

  const cancelDraft = (): void => {
    editingRef.current = false;
    coordinator.cancel(ownerKey);
    setDraft(currentDisplay);
    setError(null);
  };

  const scrub = (value: unknown): void => {
    editingRef.current = true;
    setDraft(ParameterValuePresenter.formatValue(value));
    preview(value, true);
  };

  const reset = (): void => {
    editingRef.current = false;
    setDraft(ParameterValuePresenter.formatValue(model.parameter.default));
    submit(model.parameter.default);
  };

  const statusError = model.error ?? error;
  const describedBy = statusError === null ? undefined : `${ParameterValuePresenter.inputId(model)}-error`;

  return (
    <div
      ref={rootRef}
      {...{ [INSPECTOR_EDIT_OWNER_ATTRIBUTE]: ownerKey }}
      className="flex min-w-0 flex-col gap-0.5 rounded-md px-1.5 py-px transition-colors hover:bg-accent/50 focus-within:bg-accent/50"
      data-parameter-kind={model.parameter.kind}
      data-parameter-status={ParameterValuePresenter.status(model, error)}
      data-testid={`semantic-parameter-${model.id}`}
    >
      <ParameterEditor
        model={model}
        draft={draft}
        disabled={locked || model.broken || model.invalid || model.locked}
        describedBy={describedBy}
        onDraftChange={changeDraft}
        onDraftCommit={commitDraft}
        onDraftCancel={cancelDraft}
        onScrub={scrub}
        onScrubEnd={finish}
        onSubmit={submit}
      />
      {(model.mixed || model.invalid) && (
        <div className={INSPECTOR_PROPERTY_ROW}>
          <span className="col-start-2 text-[11px] text-muted-foreground">
            {model.mixed ? t("inspector.mixed") : t("inspector.parametersInvalid")}
          </span>
        </div>
      )}
      <ParameterValueStatus model={model} error={statusError} onReset={reset} />
    </div>
  );
}
