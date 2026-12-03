import type { AuthEvent, AuthInteraction, AuthPrompt } from "@earendil-works/pi-ai";

import type { PiAuthEvent } from "@/Application/Providers/Pi/Types/PiAuthEvent";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";
import type { PiAuthPrompt } from "@/Application/Providers/Pi/Types/PiAuthPrompt";

export class PiAuthInteractionAdapter
{
  static toInteraction(interaction: PiAuthInteraction): AuthInteraction
  {
    return {
      prompt: (prompt) => interaction.prompt(PiAuthInteractionAdapter.toPrompt(prompt)),
      notify: (event) => {
        interaction.notify(PiAuthInteractionAdapter.toEvent(event));
      },
    };
  }

  static toPrompt(prompt: AuthPrompt): PiAuthPrompt
  {
    switch (prompt.type) {
      case "text":
        return { type: "text", message: prompt.message, ...(prompt.placeholder === undefined ? {} : { placeholder: prompt.placeholder }) };

      case "secret":
        return { type: "secret", message: prompt.message, ...(prompt.placeholder === undefined ? {} : { placeholder: prompt.placeholder }) };

      case "select":
        return {
          type: "select",
          message: prompt.message,
          options: prompt.options.map((option) => ({
            id: option.id,
            label: option.label,
            ...(option.description === undefined ? {} : { description: option.description }),
          })),
        };

      case "manual_code":
        return {
          type: "manual-code",
          message: prompt.message,
          ...(prompt.placeholder === undefined ? {} : { placeholder: prompt.placeholder }),
        };
    }
  }

  static toEvent(event: AuthEvent): PiAuthEvent
  {
    switch (event.type) {
      case "info":
        return {
          type: "info",
          message: event.message,
          ...(event.links === undefined ? {} : { links: event.links }),
        };

      case "auth_url":
        return {
          type: "auth-url",
          url: event.url,
          ...(event.instructions === undefined ? {} : { instructions: event.instructions }),
        };

      case "device_code":
        return {
          type: "device-code",
          userCode: event.userCode,
          verificationUri: event.verificationUri,
          ...(event.intervalSeconds === undefined ? {} : { intervalSeconds: event.intervalSeconds }),
          ...(event.expiresInSeconds === undefined ? {} : { expiresInSeconds: event.expiresInSeconds }),
        };

      case "progress":
        return { type: "progress", message: event.message };
    }
  }
}
