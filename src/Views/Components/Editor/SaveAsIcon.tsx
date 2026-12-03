import { useId } from "react";

const PENCIL = "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z";
const PENCIL_PLACE = "translate(11.5 11.5) scale(0.55)";

export function SaveAsIcon()
{
  const mask = useId();

  return (
    <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
      <mask id={mask}>
        <rect fill="white" height="24" width="24" />
        <path d={PENCIL} stroke="black" strokeWidth={9} transform={PENCIL_PLACE} />
      </mask>
      <g mask={`url(#${mask})`}>
        <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
        <path d="M7 3v4a1 1 0 0 0 1 1h7" />
      </g>
      <path d={PENCIL} strokeWidth={3.6} transform={PENCIL_PLACE} />
    </svg>
  );
}
