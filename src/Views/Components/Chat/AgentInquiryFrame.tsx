import { useTranslation } from "react-i18next";

import type { AgentInquiryFrameProps } from "@/Views/Models/Chat/Interfaces/AgentInquiryFrameProps";

export function AgentInquiryFrame({ icon: Icon, title, testId, children }: AgentInquiryFrameProps)
{
  const { t } = useTranslation("editor");

  return (
    <section
      aria-label={t("chat.inquiry.label")}
      className="@container flex min-w-0 flex-col gap-3 rounded-xl border border-primary/30 bg-card p-3 shadow-xs animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
      data-testid={testId}
    >
      <header className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground">{t("chat.inquiry.waiting")}</p>
        </div>
      </header>
      {children}
    </section>
  );
}
