import type { ComposerSendStopButtonProps } from "@/Views/Models/Chat/Interfaces/ComposerSendStopButtonProps";

export function ComposerSendStopButton({ running, disabled, label, onClick }: ComposerSendStopButtonProps)
{
  return (
    <button
      type="button"
      data-testid={running ? "chat-stop" : "chat-send"}
      data-state={running ? "stop" : "send"}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="group/send grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-[background-color,opacity,transform] duration-200 hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 active:scale-95 disabled:opacity-40"
    >
      <span aria-hidden="true" className="relative block size-4">
        <span className="absolute left-[7px] top-[2.5px] h-[11px] w-[2px] rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.65,0,0.35,1)] group-data-[state=stop]/send:left-[3px] group-data-[state=stop]/send:top-[3px] group-data-[state=stop]/send:h-[10px] group-data-[state=stop]/send:w-[10px] group-data-[state=stop]/send:rounded-[2.5px]" />
        <span className="absolute left-[7px] top-[2.5px] h-[6.5px] w-[2px] origin-[50%_1px] rotate-45 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.65,0,0.35,1)] group-data-[state=stop]/send:rotate-0 group-data-[state=stop]/send:scale-y-0 group-data-[state=stop]/send:opacity-0" />
        <span className="absolute left-[7px] top-[2.5px] h-[6.5px] w-[2px] origin-[50%_1px] -rotate-45 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.65,0,0.35,1)] group-data-[state=stop]/send:rotate-0 group-data-[state=stop]/send:scale-y-0 group-data-[state=stop]/send:opacity-0" />
      </span>
    </button>
  );
}
