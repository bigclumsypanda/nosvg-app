import { Input } from "@/Views/Components/Ui/input";

export function TextField({
  label,
  value,
  onChange,
  onBlur,
  onFocus,
  invalid = false,
  describedBy,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onBlur: (value: string) => void;
  readonly onFocus?: () => void;
  readonly invalid?: boolean;
  readonly describedBy?: string;
})
{
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Input
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className="h-7 px-2 text-xs"
        type="text"
        value={value}
        onBlur={(event) => onBlur(event.currentTarget.value)}
        onChange={(event) => onChange(event.currentTarget.value)}
        onFocus={onFocus}
      />
    </label>
  );
}
