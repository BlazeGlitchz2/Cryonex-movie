import { createContext, useContext } from "react";
import type { UIStyle } from "../../store/cinema";

export const SiteStyle = createContext<UIStyle>("screening");
export function useSiteStyle(): UIStyle {
  return useContext(SiteStyle);
}
