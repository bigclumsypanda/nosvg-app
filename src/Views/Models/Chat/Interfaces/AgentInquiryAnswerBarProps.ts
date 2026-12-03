export interface AgentInquiryAnswerBarProps
{
  readonly testId: string;
  readonly onSubmit: (text: string) => void;
  readonly onDelegate: () => void;
}
