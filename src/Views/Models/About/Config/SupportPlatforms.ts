import { Coffee, Gift, HandHeart } from "lucide-react";

import type { SupportPlatform } from "../Interfaces/SupportPlatform";

export const SUPPORT_PLATFORMS: readonly SupportPlatform[] = [
  { id: "tipeee", name: "Tipeee", url: "https://en.tipeee.com/andriiplaksin/", icon: Gift },
  { id: "kofi", name: "Ko-fi", url: "https://ko-fi.com/skystm", icon: Coffee },
  { id: "patreon", name: "Patreon", url: "https://www.patreon.com/cw/SkySTM", icon: HandHeart },
];
