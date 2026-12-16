import type { ReactNode } from "react";
import type { MediaItem } from "../../types/media";

export type HomeSection = "home" | "movies" | "series" | "anime" | "search" | "list";
export type HomeStyleProps = {
  section: HomeSection;
  onSectionChange: (section: HomeSection) => void;
  featured: MediaItem[];
  children: ReactNode;
  search?: ReactNode;
  entries: MediaItem[];
  pagination?: ReactNode;
};
export type HomeCatalogueProps = HomeStyleProps;
