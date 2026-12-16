import { ArrowDown, Film } from "lucide-react";
import { useInView } from "framer-motion";
import { useRef, useState } from "react";
import { MediaCard } from "../shared/MediaCard";
import { useHomeCatalogue } from "./useHomeCatalogue";

function MovieFeedResults() {
  const { entries, pagination } = useHomeCatalogue("movies");
  return <>
    {entries.length > 0 && <div className="cx-catalogue-grid" data-home-movies>
      {entries.map((entry) => <MediaCard key={`${entry.mediaType}:${entry.id}`} item={entry} caption />)}
    </div>}
    {pagination}
  </>;
}

export function HomeMovieFeed() {
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [requested, setRequested] = useState(false);
  const visible = useInView(section, { once: true, margin: "0px 0px 300px 0px" });
  return (
    <section className="cx-home-movies" id="home-movie-feed" aria-labelledby="home-movie-feed-title" ref={section}>
      <header>
        <span aria-hidden="true"><Film size={19} /></span>
        <div>
          <h2 ref={heading} id="home-movie-feed-title" tabIndex={-1}>Keep browsing movies</h2>
          <p>More films from TMDB load as you scroll. Streaming availability varies.</p>
        </div>
      </header>
      {visible || requested ? <MovieFeedResults /> :
        <button type="button" data-action="secondary" onClick={() => { setRequested(true); heading.current?.focus(); }}>
          <ArrowDown size={16} aria-hidden="true" /> Show movies
        </button>}
    </section>
  );
}
