import { Slider } from "@/Views/Components/Ui/slider";

export type DrawingSliderRowProps = {
  readonly label: string;
  readonly value: number;
  readonly minimum: number;
  readonly maximum: number;
  readonly step: number;
  readonly display?: string;
  readonly onChange: (value: number) => void;
};

export function DrawingSliderRow({ label, value, minimum, maximum, step, display, onChange }: DrawingSliderRowProps)
{
  return (
    <div className="flex items-center gap-2">
      <span className="w-[4.5rem] shrink-0 truncate text-[11px] text-muted-foreground">{label}</span>
      <Slider
        aria-label={label}
        className="min-w-0 flex-1"
        max={maximum}
        min={minimum}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next ?? value)}
      />
      <span className="w-9 shrink-0 rounded-sm bg-muted px-1 py-0.5 text-right text-[11px] tabular-nums text-foreground">
        {display ?? Math.round(value)}
      </span>
    </div>
  );
}
