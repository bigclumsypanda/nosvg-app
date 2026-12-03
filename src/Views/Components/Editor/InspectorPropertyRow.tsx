import { INSPECTOR_PROPERTY_CONTROL, INSPECTOR_PROPERTY_LABEL, INSPECTOR_PROPERTY_ROW } from "@/Views/Models/Editor/Inspector/Config/InspectorPropertyGrid";
import type { InspectorPropertyRowProps } from "@/Views/Models/Editor/Inspector/Interfaces/InspectorPropertyRowProps";

export function InspectorPropertyRow({ label, htmlFor, icon, children, testId }: InspectorPropertyRowProps)
{
  return (
    <div className={INSPECTOR_PROPERTY_ROW} data-testid={testId}>
      <label className={INSPECTOR_PROPERTY_LABEL} htmlFor={htmlFor} title={label}>
        {icon}
        <span className="min-w-0 truncate">{label}</span>
      </label>
      <div className={INSPECTOR_PROPERTY_CONTROL}>{children}</div>
    </div>
  );
}
