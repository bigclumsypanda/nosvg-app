export type AgentInquiryAnswer = { readonly kind: "option"; readonly index: number } | { readonly kind: "text"; readonly text: string } | { readonly kind: "delegate" };
