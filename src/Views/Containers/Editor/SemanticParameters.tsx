import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { LayerGroupHeading } from "../../Components/Editor/LayerGroupHeading";
import type { ParameterGroupControlsProps } from "../../Models/Editor/SemanticParameters/Interfaces/ParameterGroupControlsProps";
import type { SemanticParametersProps } from "../../Models/Editor/SemanticParameters/Interfaces/SemanticParametersProps";
import { ParameterGroupCollector } from "../../Models/Editor/SemanticParameters/Models/ParameterGroupCollector";
import { ParameterModelFactory } from "../../Models/Editor/SemanticParameters/Models/ParameterModelFactory";
import { ParameterControl } from "./ParameterControl";

export function SemanticParameters({ session, roots, diagnostics, mode }: SemanticParametersProps)
{
  const { t } = useTranslation("editor");
  const state = session.engine.treeState();
  const selectionKey = roots.map((root) => root.id).join("|");
  const groups = useMemo(() => mode === "tree" ? ParameterGroupCollector.collect(roots) : [], [mode, roots]);

  const sharedModels = useMemo(() => mode === "shared" ? ParameterModelFactory.build(state.manifest.layers, state.artwork, roots, diagnostics) : [], [
    diagnostics,
    mode,
    roots,
    state.artwork,
    state.manifest.layers,
  ]);

  const isEmpty = mode === "tree" ? groups.length === 0 : sharedModels.length === 0;

  return (
    <InspectorSection
      description={mode === "tree" ? t("inspector.parametersDescription") : t("inspector.parametersMultiDescription")}
      title={t("inspector.parametersTitle")}
    >
      <div className="-mx-1.5 flex min-w-0 flex-col gap-1" data-testid="inspector-parameters">
        {isEmpty && (
          <p className="px-1.5 text-xs text-muted-foreground">
            {mode === "tree" ? t("inspector.parametersEmpty") : t("inspector.parametersNoShared")}
          </p>
        )}
        {groups.map((group) => (
          <ParameterGroupControls
            key={group.node.id}
            diagnostics={diagnostics}
            group={group}
            selectionKey={selectionKey}
            session={session}
          />
        ))}
        {sharedModels.map((model) => (
          <ParameterControl
            key={model.key}
            model={model}
            selectionKey={selectionKey}
            session={session}
          />
        ))}
      </div>
    </InspectorSection>
  );
}

function ParameterGroupControls({ session, group, diagnostics, selectionKey }: ParameterGroupControlsProps)
{
  const state = session.engine.treeState();
  const models = useMemo(() => ParameterModelFactory.build(state.manifest.layers, state.artwork, [group.node], diagnostics), [diagnostics, group.node, state.artwork, state.manifest.layers]);

  return (
    <div
      className={group.nested ? "flex min-w-0 flex-col gap-px border-t pt-1 pb-1 first:border-t-0 first:pt-0" : "flex min-w-0 flex-col gap-px"}
      data-testid={`parameter-group-${group.node.id}`}
    >
      {group.nested && <LayerGroupHeading count={models.length} name={group.node.name} />}
      {models.map((model) => (
        <ParameterControl
          key={model.key}
          model={model}
          selectionKey={selectionKey}
          session={session}
        />
      ))}
    </div>
  );
}
