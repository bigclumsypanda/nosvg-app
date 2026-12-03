import { useRef } from "react";

import { useFitScale } from "@/Views/Hooks/App/useFitScale";
import { WELCOME_TOUR_ART_MAX_SCALE } from "@/Views/Models/App/Config/WelcomeTourArtConfig";
import type { WelcomeTourArtworkProps } from "@/Views/Models/App/Interfaces/WelcomeTourArtworkProps";

import { WelcomeTourAssistantArt } from "./WelcomeTourAssistantArt";
import { WelcomeTourLibraryArt } from "./WelcomeTourLibraryArt";
import { WelcomeTourParametersArt } from "./WelcomeTourParametersArt";
import { WelcomeTourReadyArt } from "./WelcomeTourReadyArt";
import { WelcomeTourWelcomeArt } from "./WelcomeTourWelcomeArt";

export function WelcomeTourArtwork({ art }: WelcomeTourArtworkProps)
{
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scale = useFitScale(box, content, WELCOME_TOUR_ART_MAX_SCALE);

  return (
    <div ref={box} aria-hidden="true" className="flex size-full items-center justify-center overflow-hidden">
      <div ref={content} className="w-[30rem] shrink-0 transition-transform duration-300" style={{ transform: `scale(${scale})` }}>
        {art === "welcome" && <WelcomeTourWelcomeArt />}
        {art === "assistant" && <WelcomeTourAssistantArt />}
        {art === "parameters" && <WelcomeTourParametersArt />}
        {art === "library" && <WelcomeTourLibraryArt />}
        {art === "ready" && <WelcomeTourReadyArt />}
      </div>
    </div>
  );
}
