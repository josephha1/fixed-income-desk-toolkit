"use client";

import { FIGURES, type Figure } from "./live";

/** The market figures shown around the site. They start with the numbers saved in this build. */
export function useFigures(): Figure[] {
  return FIGURES;
}
