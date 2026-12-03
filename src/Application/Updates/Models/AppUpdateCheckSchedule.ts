import { APP_UPDATE_CONFIG } from "../Config/AppUpdateConfig";

export class AppUpdateCheckSchedule
{
  private readonly onDue: () => void;
  private firstCheck: ReturnType<typeof setTimeout> | null = null;
  private periodicCheck: ReturnType<typeof setInterval> | null = null;

  constructor(onDue: () => void)
  {
    this.onDue = onDue;
  }

  enable(): void
  {
    this.disable();
    this.firstCheck = setTimeout(this.onDue, APP_UPDATE_CONFIG.firstCheckDelayMs);
    this.periodicCheck = setInterval(this.onDue, APP_UPDATE_CONFIG.checkIntervalMs);
  }

  disable(): void
  {
    if (this.firstCheck !== null) {
      clearTimeout(this.firstCheck);
      this.firstCheck = null;
    }

    if (this.periodicCheck !== null) {
      clearInterval(this.periodicCheck);
      this.periodicCheck = null;
    }
  }
}
