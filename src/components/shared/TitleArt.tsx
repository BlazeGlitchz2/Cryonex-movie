import { TmdbImage } from "./TmdbImage";
import type { MediaDetails } from "../../types/media";

// Keep the title readable during a slow or failed title treatment fetch.
export function TitleArt({ title, details }: { title: string; details?: MediaDetails }) {
  const path = details?.titleLogos[0]?.filePath;
  return (
    <h2 className="title-art">
      <span>{title}</span>
      {path && <TmdbImage
        path={path}
        alt=""
        size="w500"
        width={500}
        height={240}
        transparent
        fetchPriority="high"
        className="object-contain"
      />}
    </h2>
  );
}
