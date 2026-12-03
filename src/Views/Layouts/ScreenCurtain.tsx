import { SCREEN_TRANSITION_CONFIG } from "@/Views/Layouts/Shell/Config/ScreenTransitionConfig";
import type { ScreenCurtainProps } from "@/Views/Layouts/Shell/Interfaces/ScreenCurtainProps";
import { cn } from "@/Views/Lib/Cn/cn";

export function ScreenCurtain({ visible }: ScreenCurtainProps)
{
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-background",
        visible ? "pointer-events-auto opacity-100" : "opacity-0 transition-opacity ease-out motion-reduce:transition-none",
      )}
      data-testid="screen-curtain"
      data-visible={visible}
      style={visible ? undefined : { transitionDuration: `${SCREEN_TRANSITION_CONFIG.fadeMs}ms` }}
    >
      <img
        alt=""
        className={cn("size-14 rounded-2xl shadow-lg", visible && "animate-in fade-in-0 zoom-in-90 duration-500 ease-out motion-reduce:animate-none")}
        draggable={false}
        height={56}
        src="/logo.png"
        width={56}
      />
    </div>
  );
}
