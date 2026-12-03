import { BETA_VERSION_PATTERN, STABLE_VERSION_PATTERN } from "../Config/AppVersionPatterns";
import { APP_VERSION_STAGE } from "../Config/AppVersionStage";

export class AppVersionLabel
{
  static format(version: string): string
  {
    const packedBeta = BETA_VERSION_PATTERN.exec(version);

    if (packedBeta?.[1] !== undefined && packedBeta?.[2] !== undefined) {
      return `${packedBeta[1]} Beta ${packedBeta[2]}`;
    }

    const stable = STABLE_VERSION_PATTERN.exec(version);

    if (stable?.[1] !== undefined && APP_VERSION_STAGE.length > 0) {
      return `${stable[1]} ${APP_VERSION_STAGE}`;
    }

    return version;
  }
}
