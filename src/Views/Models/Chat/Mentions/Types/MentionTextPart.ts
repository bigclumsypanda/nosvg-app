export type MentionTextPart = { readonly kind: "text"; readonly text: string } | { readonly kind: "chip"; readonly type: string; readonly label: string; readonly id: string };
