export const FULL_VIEW_LAYOUT = Object.freeze({
  transitionMs: 220,
  folded: Object.freeze({
    layers: "[&>#layers]:!grow-0",
    inspector: "[&>#inspector]:!grow-0",
    chat: "[&>#chat]:!grow-0",
  }),
  settled: Object.freeze({
    layers: "[&>#layers]:!overflow-hidden",
    inspector: "[&>#inspector]:!overflow-hidden",
    chat: "[&>#chat]:!overflow-hidden",
  }),
  sliding: Object.freeze({
    layers: "[&>#layers]:relative [&>#layers]:z-20 [&>#layers]:!overflow-visible",
    inspector: "[&>#inspector]:relative [&>#inspector]:z-20 [&>#inspector]:!overflow-visible",
    chat: "[&>#chat]:relative [&>#chat]:z-20 [&>#chat]:!overflow-visible",
  }),
  slideOut: Object.freeze({
    left: "absolute top-0 left-0 animate-out fade-out-0 slide-out-to-left fill-mode-forwards duration-200 ease-in",
    right: "absolute top-0 right-0 animate-out fade-out-0 slide-out-to-right fill-mode-forwards duration-200 ease-in",
    bottom: "absolute bottom-0 left-0 animate-out fade-out-0 slide-out-to-bottom fill-mode-forwards duration-200 ease-in",
  }),
  rail: Object.freeze({
    slideOut: "pointer-events-none absolute inset-y-0 left-0 z-30 animate-out fade-out-0 slide-out-to-left fill-mode-forwards duration-200 ease-in",
    slideIn: "animate-in fade-in-0 slide-in-from-left duration-200 ease-out",
  }),
  slideIn: Object.freeze({
    left: "animate-in fade-in-0 slide-in-from-left duration-200 ease-out",
    right: "animate-in fade-in-0 slide-in-from-right duration-200 ease-out",
    bottom: "animate-in fade-in-0 slide-in-from-bottom duration-200 ease-out",
  }),
});
