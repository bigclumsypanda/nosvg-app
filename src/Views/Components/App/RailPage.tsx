import { TabsContent } from "@/Views/Components/Ui/tabs";
import { cn } from "@/Views/Lib/Cn/cn";
import type { RailPageProps } from "@/Views/Models/App/Interfaces/RailPageProps";

export function RailPage({ value, children, className, keepMounted = false }: RailPageProps)
{
  return (
    <TabsContent
      className={cn("min-h-0 min-w-0 bg-background animate-in fade-in-0 duration-200 data-[state=inactive]:hidden", className)}
      forceMount={keepMounted ? true : undefined}
      value={value}
    >
      <div className="h-full w-full">{children}</div>
    </TabsContent>
  );
}
