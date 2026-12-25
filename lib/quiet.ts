/** Spread on a drawing that can be dragged and also used with keys. The focus ring then shows for the keyboard only. */
export const quietFocus = {
  onPointerDownCapture: (e: React.PointerEvent<SVGSVGElement>) => { e.currentTarget.dataset.quiet = ""; },
  onKeyDownCapture: (e: React.KeyboardEvent<SVGSVGElement>) => { delete e.currentTarget.dataset.quiet; },
  onBlur: (e: React.FocusEvent<SVGSVGElement>) => { delete e.currentTarget.dataset.quiet; },
};
