import { Download, Eye, EyeOff, Lock, LockOpen } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { TransformManipulation } from "@/Domain/Geometry/Models/TransformManipulation";
import { TextRunLocator } from "@/Domain/Text/Models/TextRunLocator";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { BooleanControl } from "@/Views/Components/Editor/BooleanControl";
import { NumericField } from "@/Views/Components/Editor/NumericField";
import { TextField } from "@/Views/Components/Editor/TextField";
import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { Slider } from "@/Views/Components/Ui/slider";
import { cn } from "@/Views/Lib/Cn/cn";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { GEOMETRY_EPSILON } from "../../Models/Editor/Inspector/Config/GeometryEpsilon";
import { INSPECTOR_EDIT_OWNER_ATTRIBUTE } from "../../Models/Editor/Inspector/Config/InspectorEditConfig";
import { INSPECTOR_NUMBER_INPUT_CLASS } from "../../Models/Editor/Inspector/Config/InspectorFieldClass";
import type { SelectionDraft } from "../../Models/Editor/Inspector/Interfaces/SelectionDraft";
import type { SelectionInspectorProps } from "../../Models/Editor/Inspector/Interfaces/SelectionInspectorProps";
import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";
import { InspectorNumberFormat } from "../../Models/Editor/Inspector/Models/InspectorNumberFormat";
import { MixedValueGuard } from "../../Models/Editor/Inspector/Models/MixedValueGuard";
import { RotationEditPlanner } from "../../Models/Editor/Inspector/Models/RotationEditPlanner";
import { SelectionDraftFactory } from "../../Models/Editor/Inspector/Models/SelectionDraftFactory";
import { SelectionModelFactory } from "../../Models/Editor/Inspector/Models/SelectionModelFactory";
import { TransformMeasurement } from "../../Models/Editor/Inspector/Models/TransformMeasurement";
import type { BoundsField } from "../../Models/Editor/Inspector/Types/BoundsField";
import type { FocusedField } from "../../Models/Editor/Inspector/Types/FocusedField";
import { EditLockFieldset } from "./EditLockFieldset";

import { LayerClipSlotSection } from "./LayerClipSlotSection";
import { LayerSortingControls } from "./LayerSortingControls";
import { SemanticParameters } from "./SemanticParameters";
import { TextRuns } from "./TextRuns";

export function SelectionInspector({
  session,
  model,
  diagnostics,
  onExportSelection,
  sortingLayers,
  onManageSortingLayers,
}: SelectionInspectorProps)
{
  const { t } = useTranslation("editor");
  // Radix sliders are not native controls: the edit lock's disabled fieldset does not reach them.
  const { locked } = useEditLock();
  const isSingle = model.roots.length === 1;
  const singleRootId = isSingle ? model.roots[0]?.id : undefined;
  const artwork = session.engine.treeState().artwork;
  const textRuns = useMemo(() => singleRootId === undefined ? [] : TextRunLocator.within(artwork, singleRootId), [artwork, singleRootId]);
  const [draft, setDraft] = useState<SelectionDraft>(() => SelectionDraftFactory.selection(model));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<FocusedField | null>(null);
  const focusedFieldsRef = useRef<Set<FocusedField>>(new Set());
  const selectionKeyRef = useRef(model.key);
  const coordinator = InspectorEditCoordinator.for(session.engine);
  const opacityOwner = `opacity:${model.key}`;
  const [liveOpacity, setLiveOpacity] = useState<number | null>(null);
  const committedOpacityRef = useRef<number | null>(null);

  useEffect(() => {
    const selectionChanged = selectionKeyRef.current !== model.key;
    selectionKeyRef.current = model.key;
    const next = SelectionDraftFactory.selection(model);

    setDraft((current) => {
      if (selectionChanged) {
        return next;
      }

      return {
        ...current,
        ...(focusedFieldsRef.current.has("name") ? {} : { name: next.name }),
        ...(focusedFieldsRef.current.has("x") ? {} : { x: next.x }),
        ...(focusedFieldsRef.current.has("y") ? {} : { y: next.y }),
        ...(focusedFieldsRef.current.has("width") ? {} : { width: next.width }),
        ...(focusedFieldsRef.current.has("height") ? {} : { height: next.height }),
        ...(focusedFieldsRef.current.has("scaleX") ? {} : { scaleX: next.scaleX }),
        ...(focusedFieldsRef.current.has("scaleY") ? {} : { scaleY: next.scaleY }),
        ...(focusedFieldsRef.current.has("opacity") ? {} : { opacity: next.opacity }),
        ...(focusedFieldsRef.current.has("rotation") ? {} : { rotation: next.rotation }),
      };
    });

    if (selectionChanged) {
      setValidationError(null);
      setInvalidField(null);
    }
  }, [model]);

  useEffect(() => () => {
    coordinator.commit(opacityOwner);
    setLiveOpacity(null);
  }, [coordinator, opacityOwner]);

  const markFocused = (field: FocusedField): void => {
    focusedFieldsRef.current.add(field);
  };

  const markBlurred = (field: FocusedField): void => {
    focusedFieldsRef.current.delete(field);
  };

  const updateDraft = (field: keyof SelectionDraft, value: string): void => {
    setValidationError(null);
    setInvalidField(null);
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const failField = (field: FocusedField, key: string): void => {
    setValidationError(t(key));
    setInvalidField(field);
  };

  const submit = (operations: readonly DocumentOperation[], label: string): boolean => {
    if (operations.length === 0) {
      return false;
    }

    try {
      coordinator.submit({ operations, label });
      setValidationError(null);
      setInvalidField(null);

      return true;
    } catch {
      setValidationError(t("inspector.errors.stale"));
      setInvalidField(null);

      return false;
    }
  };

  const submitName = (rawValue: string): void => {
    if (!isSingle) {
      return;
    }

    const value = rawValue.trim();

    if (value.length === 0 || value.length > 256) {
      failField("name", "inspector.errors.invalidName");

      return;
    }

    if (value === model.roots[0]?.name) {
      return;
    }

    submit([{ type: "rename_layer", layerId: model.roots[0]!.id, name: value }], "Inspector name");
  };

  const submitBoolean = (kind: "visibility" | "lock", value: boolean): void => {
    const operations = model.roots.map((root) =>
      kind === "visibility" ? ({ type: "set_visibility", targetId: root.id, visible: value } as const) : ({ type: "set_locked", layerId: root.id, locked: value } as const)
    );

    submit(operations, `Inspector ${kind}`);
  };

  const submitBounds = (field: BoundsField, rawValue: string): void => {
    coordinator.settle();

    const value = InspectorNumberFormat.parseFinite(rawValue);

    if (value === null) {
      failField(field, "inspector.errors.invalidNumber");

      return;
    }

    if ((field === "width" || field === "height") && value <= 0) {
      failField(field, "inspector.invalidSize");

      return;
    }

    const context = SelectionModelFactory.transformContext(session, model.roots.map((root) => root.id));

    if (context === null) {
      return;
    }

    if (
      (field === "width" && context.bounds.width <= GEOMETRY_EPSILON)
      || (field === "height" && context.bounds.height <= GEOMETRY_EPSILON)
    ) {
      failField(field, "inspector.errors.zeroBounds");

      return;
    }

    const nextBounds = {
      x: field === "x" ? value : context.bounds.x,
      y: field === "y" ? value : context.bounds.y,
      width: field === "width" ? value : context.bounds.width,
      height: field === "height" ? value : context.bounds.height,
    };

    const scale = {
      x: context.bounds.width <= GEOMETRY_EPSILON ? 1 : nextBounds.width / context.bounds.width,
      y: context.bounds.height <= GEOMETRY_EPSILON ? 1 : nextBounds.height / context.bounds.height,
    };

    const scaledTopLeft = {
      x: context.bounds.x + (context.bounds.width - nextBounds.width) / 2,
      y: context.bounds.y + (context.bounds.height - nextBounds.height) / 2,
    };

    try {
      const operations = TransformManipulation.operations(session.engine.treeState().artwork, context.selection, {
        scale,
        translation: {
          x: nextBounds.x - scaledTopLeft.x,
          y: nextBounds.y - scaledTopLeft.y,
        },
        preserveAspectRatio: false,
      });

      submit(operations, "Inspector bounds");
    } catch {
      failField(field, "inspector.errors.invalidTransform");
    }
  };

  const submitRotation = (rawValue: string): void => {
    coordinator.settle();

    if (rawValue.trim() === "" && MixedValueGuard.is(model.rotation)) {
      return;
    }

    const value = InspectorNumberFormat.parseFinite(rawValue);

    if (value === null) {
      failField("rotation", "inspector.errors.invalidNumber");

      return;
    }

    try {
      submit(RotationEditPlanner.operations(session, model.roots, value, model.rotation), "Inspector rotation");
    } catch {
      failField("rotation", "inspector.errors.invalidTransform");
    }
  };

  const submitScale = (field: "scaleX" | "scaleY", rawValue: string): void => {
    coordinator.settle();

    const value = InspectorNumberFormat.parseFinite(rawValue);

    if (value === null || Math.abs(value) <= GEOMETRY_EPSILON) {
      failField(field, "inspector.errors.invalidScale");

      return;
    }

    const context = SelectionModelFactory.transformContext(session, model.roots.map((root) => root.id));

    if (context === null) {
      return;
    }

    const tree = session.engine.treeState().artwork;
    const currentComponents = context.selection.targets.map((target) => TransformMeasurement.readComponents(tree, target.path));

    if (
      currentComponents.some((components) =>
        !components.compatible
        || Math.abs(components.scaleX) <= GEOMETRY_EPSILON
        || Math.abs(components.scaleY) <= GEOMETRY_EPSILON
      )
    ) {
      failField(field, "inspector.errors.incompatibleTransform");

      return;
    }

    const operations = context.selection.targets.flatMap((target, index) => {
      const components = currentComponents[index]!;
      const nextX = field === "scaleX" ? value : components.scaleX;
      const nextY = field === "scaleY" ? value : components.scaleY;
      const single = TransformManipulation.selection(tree, [{ ...target }]);

      if (single === null) {
        return [];
      }

      return TransformManipulation.operations(tree, single, {
        scale: { x: nextX / components.scaleX, y: nextY / components.scaleY },
        preserveAspectRatio: false,
      });
    });

    submit(operations, "Inspector scale");
  };

  const previewOpacity = (value: number): void => {
    const operations = model.roots.map((root) => ({
      type: "set_property",
      targetId: root.id,
      attribute: "opacity",
      value: InspectorNumberFormat.format(value),
    } as const));

    try {
      coordinator.preview({ ownerKey: opacityOwner, label: "Inspector opacity", operations });
      setLiveOpacity(value);
    } catch {
      setLiveOpacity(null);
      failField("opacity", "inspector.errors.invalidTransform");
    }
  };

  const updateOpacity = (rawValue: string): void => {
    const value = InspectorNumberFormat.parseOpacity(rawValue);
    setDraft((current) => ({ ...current, opacity: rawValue }));

    if (value === null) {
      failField("opacity", "inspector.errors.invalidOpacity");

      return;
    }

    setValidationError(null);
    setInvalidField(null);
    previewOpacity(value);
  };

  const finishOpacity = (): void => {
    setLiveOpacity(null);

    if (coordinator.commit(opacityOwner) !== null) {
      setValidationError(t("inspector.errors.stale"));
      setInvalidField(null);
    }
  };

  const commitOnEnter = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();
    event.currentTarget.blur();
  };

  const transformDisabled = model.transformSelection === null;
  const opacityValue = MixedValueGuard.is(model.opacity) ? "" : draft.opacity;
  const mixedPlaceholder = t("inspector.mixed");
  const selectionErrorId = validationError === null ? undefined : "inspector-selection-error";
  const opacityMixedLabel = MixedValueGuard.is(model.opacity) ? t("inspector.mixedLabel", { label: t("inspector.fields.opacity") }) : undefined;
  const scaleXMixedLabel = MixedValueGuard.is(model.scales.x) ? t("inspector.mixedLabel", { label: t("inspector.fields.scaleX") }) : undefined;
  const scaleYMixedLabel = MixedValueGuard.is(model.scales.y) ? t("inspector.mixedLabel", { label: t("inspector.fields.scaleY") }) : undefined;
  const rotationMixedLabel = MixedValueGuard.is(model.rotation) ? t("inspector.mixedLabel", { label: t("inspector.fields.rotation") }) : undefined;

  return (
    <>
      <EditLockFieldset>
        <InspectorSection
          title={isSingle ? t("inspector.selectionTitle") : t("inspector.multiTitle")}
        >
          {isSingle && (
            <TextField
              label={t("inspector.fields.name")}
              value={draft.name}
              invalid={invalidField === "name"}
              describedBy={invalidField === "name" ? selectionErrorId : undefined}
              onBlur={(value) => {
                submitName(value);
                markBlurred("name");
              }}
              onChange={(value) => updateDraft("name", value)}
              onFocus={() => markFocused("name")}
            />
          )}
          {!isSingle && (
            <p className="text-[11px] text-muted-foreground">
              {t("inspector.multiDescription", { count: model.roots.length })}
            </p>
          )}
        </InspectorSection>

        {isSingle && singleRootId !== undefined && <TextRuns layerId={singleRootId} runs={textRuns} session={session} />}

        {isSingle && singleRootId !== undefined && <LayerClipSlotSection childCount={model.roots[0]?.children.length ?? 0} layerId={singleRootId} session={session} />}

        <SemanticParameters diagnostics={diagnostics} mode={isSingle ? "tree" : "shared"} roots={model.roots} session={session} />
      </EditLockFieldset>

      <InspectorSection title={t("inspector.appearanceTitle")}>
        <div className="flex flex-col gap-1.5">
          <BooleanControl
            icons={{ on: Eye, off: EyeOff }}
            label={t("inspector.fields.visibility")}
            value={model.visible}
            onChange={(value) => submitBoolean("visibility", value)}
          />
          <BooleanControl
            icons={{ on: Lock, off: LockOpen }}
            label={t("inspector.fields.lock")}
            value={model.locked}
            onChange={(value) => submitBoolean("lock", value)}
          />
          <LayerSortingControls model={model} session={session} sortingLayers={sortingLayers} onManageSortingLayers={onManageSortingLayers} />
          <EditLockFieldset>
            <div {...{ [INSPECTOR_EDIT_OWNER_ATTRIBUTE]: opacityOwner }} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="inspector-opacity" className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  {t("inspector.fields.opacity")}
                  {liveOpacity !== null && <span className="text-[11px] text-primary">{t("inspector.livePreview")}</span>}
                </label>
                <Input
                  id="inspector-opacity"
                  aria-label={opacityMixedLabel ?? t("inspector.fields.opacity")}
                  aria-invalid={invalidField === "opacity"}
                  aria-describedby={invalidField === "opacity" ? selectionErrorId : undefined}
                  className={cn("h-7 w-16 px-2 text-right text-xs", INSPECTOR_NUMBER_INPUT_CLASS)}
                  inputMode="decimal"
                  max={1}
                  min={0}
                  placeholder={mixedPlaceholder}
                  step={0.01}
                  title={opacityMixedLabel}
                  type="number"
                  value={opacityValue}
                  onBlur={() => {
                    finishOpacity();
                    markBlurred("opacity");
                  }}
                  onChange={(event) => updateOpacity(event.currentTarget.value)}
                  onFocus={() => markFocused("opacity")}
                  onKeyDown={commitOnEnter}
                />
              </div>
              <Slider
                aria-label={t("inspector.fields.opacityScrubber")}
                className="h-4"
                disabled={locked || MixedValueGuard.is(model.opacity)}
                max={1}
                min={0}
                step={0.01}
                value={[MixedValueGuard.is(model.opacity) ? 1 : (InspectorNumberFormat.parseOpacity(draft.opacity) ?? 1)]}
                onValueChange={([value]) => {
                  const committed = committedOpacityRef.current;
                  committedOpacityRef.current = null;

                  if (value !== undefined && value !== committed) {
                    markFocused("opacity");
                    updateOpacity(InspectorNumberFormat.format(value));
                  }
                }}
                onValueCommit={([value]) => {
                  committedOpacityRef.current = value ?? null;

                  if (value !== undefined) {
                    updateOpacity(InspectorNumberFormat.format(value));
                  }

                  finishOpacity();
                  markBlurred("opacity");
                }}
              />
            </div>
          </EditLockFieldset>
        </div>
      </InspectorSection>

      <EditLockFieldset>
        <InspectorSection
          description={`${t("inspector.transformDescription")} ${t("inspector.geometryNote")}`}
          title={t("inspector.transformTitle")}
        >
          <div className="grid grid-cols-2 gap-1.5">
            <NumericField
              label={t("inspector.fields.x")}
              value={model.bounds === null ? "" : draft.x}
              disabled={transformDisabled}
              invalid={invalidField === "x"}
              describedBy={invalidField === "x" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitBounds("x", value);
                markBlurred("x");
              }}
              onChange={(value) => updateDraft("x", value)}
              onFocus={() => markFocused("x")}
              onKeyDown={commitOnEnter}
            />
            <NumericField
              label={t("inspector.fields.y")}
              value={model.bounds === null ? "" : draft.y}
              disabled={transformDisabled}
              invalid={invalidField === "y"}
              describedBy={invalidField === "y" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitBounds("y", value);
                markBlurred("y");
              }}
              onChange={(value) => updateDraft("y", value)}
              onFocus={() => markFocused("y")}
              onKeyDown={commitOnEnter}
            />
            <NumericField
              label={t("inspector.fields.width")}
              value={model.bounds === null ? "" : draft.width}
              disabled={transformDisabled}
              invalid={invalidField === "width"}
              describedBy={invalidField === "width" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitBounds("width", value);
                markBlurred("width");
              }}
              onChange={(value) => updateDraft("width", value)}
              onFocus={() => markFocused("width")}
              onKeyDown={commitOnEnter}
            />
            <NumericField
              label={t("inspector.fields.height")}
              value={model.bounds === null ? "" : draft.height}
              disabled={transformDisabled}
              invalid={invalidField === "height"}
              describedBy={invalidField === "height" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitBounds("height", value);
                markBlurred("height");
              }}
              onChange={(value) => updateDraft("height", value)}
              onFocus={() => markFocused("height")}
              onKeyDown={commitOnEnter}
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <NumericField
              label={t("inspector.fields.scaleX")}
              ariaLabel={scaleXMixedLabel}
              placeholder={mixedPlaceholder}
              title={scaleXMixedLabel}
              value={MixedValueGuard.is(model.scales.x) ? "" : draft.scaleX}
              disabled={transformDisabled}
              invalid={invalidField === "scaleX"}
              describedBy={invalidField === "scaleX" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitScale("scaleX", value);
                markBlurred("scaleX");
              }}
              onChange={(value) => updateDraft("scaleX", value)}
              onFocus={() => markFocused("scaleX")}
              onKeyDown={commitOnEnter}
            />
            <NumericField
              label={t("inspector.fields.scaleY")}
              ariaLabel={scaleYMixedLabel}
              placeholder={mixedPlaceholder}
              title={scaleYMixedLabel}
              value={MixedValueGuard.is(model.scales.y) ? "" : draft.scaleY}
              disabled={transformDisabled}
              invalid={invalidField === "scaleY"}
              describedBy={invalidField === "scaleY" ? selectionErrorId : undefined}
              inputMode="decimal"
              onBlur={(value) => {
                submitScale("scaleY", value);
                markBlurred("scaleY");
              }}
              onChange={(value) => updateDraft("scaleY", value)}
              onFocus={() => markFocused("scaleY")}
              onKeyDown={commitOnEnter}
            />
          </div>
          <NumericField
            label={t("inspector.fields.rotation")}
            ariaLabel={rotationMixedLabel}
            title={rotationMixedLabel ?? t("inspector.fields.rotationHint")}
            value={draft.rotation}
            placeholder={mixedPlaceholder}
            disabled={transformDisabled}
            invalid={invalidField === "rotation"}
            describedBy={invalidField === "rotation" ? selectionErrorId : undefined}
            inputMode="decimal"
            onBlur={(value) => {
              submitRotation(value);
              markBlurred("rotation");
            }}
            onChange={(value) => updateDraft("rotation", value)}
            onFocus={() => markFocused("rotation")}
            onKeyDown={commitOnEnter}
          />
          {model.locked !== false && <p className="text-[11px] text-muted-foreground">{t("inspector.locked")}</p>}
          {validationError !== null && (
            <p
              id="inspector-selection-error"
              aria-live="polite"
              className="text-xs text-destructive"
              role="alert"
            >
              {validationError}
            </p>
          )}
        </InspectorSection>
      </EditLockFieldset>

      {onExportSelection !== undefined && (
        <InspectorSection title={t("inspector.exportTitle")}>
          <Button
            className="h-7 w-full px-2 text-xs"
            size="sm"
            type="button"
            variant="outline"
            onClick={() => void onExportSelection(model.roots.map((root) => root.id))}
          >
            <Download aria-hidden="true" className="size-3.5" data-icon="inline-start" />
            {t("inspector.exportSelection")}
          </Button>
        </InspectorSection>
      )}

      {diagnostics.length > 0 && (
        <InspectorSection title={t("inspector.warnings.bindings")}>
          <div className="rounded border border-destructive/50 bg-destructive/5 p-2" role="alert">
            <p className="text-xs text-destructive">
              {t("inspector.warnings.bindingCount", { count: diagnostics.length })}
            </p>
          </div>
        </InspectorSection>
      )}
    </>
  );
}
