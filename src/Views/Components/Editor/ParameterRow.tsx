import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { INSPECTOR_PROPERTY_CONTROL, INSPECTOR_PROPERTY_LABEL, INSPECTOR_PROPERTY_ROW } from "@/Views/Models/Editor/Inspector/Config/InspectorPropertyGrid";
import { PARAMETER_KIND_ICONS } from "@/Views/Models/Editor/SemanticParameters/Config/ParameterKindIcons";
import type { ParameterModel } from "@/Views/Models/Editor/SemanticParameters/Types/ParameterModel";

type ParameterRowProps = {
  readonly model: ParameterModel;
  readonly control: ReactNode;
  readonly iconProps?: HTMLAttributes<HTMLSpanElement>;
};

export function ParameterRow({ model, control, iconProps }: ParameterRowProps)
{
  const Icon = PARAMETER_KIND_ICONS[model.parameter.kind];

  return (
    <div className={INSPECTOR_PROPERTY_ROW}>
      <div className={INSPECTOR_PROPERTY_LABEL}>
        <span
          aria-hidden="true"
          {...iconProps}
          className={cn("flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground [&_svg]:size-3.5", iconProps?.className)}
        >
          <Icon />
        </span>
        <span className="min-w-0 truncate" title={model.parameter.name}>
          {model.parameter.name}
        </span>
      </div>
      <div className={INSPECTOR_PROPERTY_CONTROL}>{control}</div>
    </div>
  );
}
