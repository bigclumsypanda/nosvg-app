import { Input } from "@/Views/Components/Ui/input";
import { cn } from "@/Views/Lib/Cn/cn";
import { INSPECTOR_NUMBER_INPUT_CLASS } from "@/Views/Models/Editor/Inspector/Config/InspectorFieldClass";
import type { NumericFieldProps } from "@/Views/Models/Editor/Inspector/Interfaces/NumericFieldProps";

export function NumericField({
  label,
  value,
  onChange,
  onBlur,
  onFocus,
  onKeyDown,
  disabled = false,
  readOnly = false,
  placeholder,
  title,
  ariaLabel,
  invalid = false,
  describedBy,
  inputMode,
  min,
  max,
  step,
  type = "number",
}: NumericFieldProps)
{
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Input
        aria-label={ariaLabel ?? label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn("h-7 px-2 text-xs", INSPECTOR_NUMBER_INPUT_CLASS)}
        disabled={disabled}
        inputMode={inputMode}
        max={max}
        min={min}
        placeholder={placeholder}
        readOnly={readOnly}
        step={step}
        title={title}
        type={type}
        value={value}
        onBlur={(event) => onBlur(event.currentTarget.value)}
        onChange={(event) => onChange(event.currentTarget.value)}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}
