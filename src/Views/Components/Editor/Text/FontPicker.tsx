import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";
import { Button } from "@/Views/Components/Ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/Views/Components/Ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import { cn } from "@/Views/Lib/Cn/cn";
import type { FontPickerProps } from "@/Views/Models/Editor/Text/Interfaces/FontPickerProps";
import { FontPickerGroups } from "@/Views/Models/Editor/Text/Models/FontPickerGroups";

export function FontPicker({ value, customFamily, onChange, ariaLabel, className }: FontPickerProps)
{
  const { t } = useTranslation("editor");
  const [open, setOpen] = useState(false);
  const selected = TextFontCatalog.byId(value);
  const groups = FontPickerGroups.build();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          aria-expanded={open}
          aria-label={ariaLabel}
          className={cn("h-7 min-w-0 justify-between gap-1 px-2 text-xs font-normal", className)}
          role="combobox"
          type="button"
          variant="outline"
        >
          <span className="truncate" style={selected === undefined ? undefined : { fontFamily: TextFontCatalog.familyStack(selected) }}>
            {selected?.label ?? customFamily ?? t("text.fontInherited")}
          </span>
          <ChevronsUpDown aria-hidden="true" className="size-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0" sideOffset={4}>
        <Command>
          <CommandInput className="h-8 text-xs" placeholder={t("text.fontSearch")} />
          <CommandList className="max-h-72">
            <CommandEmpty className="py-6 text-center text-xs text-muted-foreground">{t("text.fontEmpty")}</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.category} heading={t(`text.categories.${group.category}`)}>
                {group.fonts.map((font) => (
                  <CommandItem
                    key={font.id}
                    className="gap-2 py-1.5"
                    value={`${font.label} ${font.category}`}
                    onSelect={() => {
                      onChange(font.id);
                      setOpen(false);
                    }}
                  >
                    <Check aria-hidden="true" className={cn("size-3.5 shrink-0", font.id === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1 truncate text-[13px] leading-5" style={{ fontFamily: TextFontCatalog.familyStack(font) }}>
                      {font.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-[13px] leading-5 text-muted-foreground"
                      style={{ fontFamily: TextFontCatalog.familyStack(font) }}
                    >
                      {t("text.fontSample")}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
