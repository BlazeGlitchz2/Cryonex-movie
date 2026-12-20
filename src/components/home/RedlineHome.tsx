import { ArrowRight, ChevronLeft, ChevronRight, Film } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { RedlineCommands } from "../shell/RedlineCommands";
import { TmdbImage } from "../shared/TmdbImage";

const number = (n: number) => String(n).padStart(2, "0");
const keyFor = (item: MediaItem) => item.mediaType + ":" + item.id;

export function RedlineHome({ titles, children }: { titles: MediaItem[]; children: ReactNode }) {
  const [chosen, setChosen] = useState("");
  const [change, setChange] = useState(0);
  const still = useAppStore((s) => s.cinema.still);
  const open = useUIStore((s) => s.openDetail);
  const reel = titles.slice(0, 4);
  const index = Math.max(0, reel.findIndex(item => keyFor(item) === chosen));
  const film = reel[index];
  function select(i: number) {
    if (i === index) return;
    setChosen(keyFor(reel[i]));
    setChange(n => n + 1);
  }
  function step(direction: number) { select((index + direction + reel.length) % reel.length); }
  return <div className="red-home">
    <section className="red-stage" aria-label="Redline screening room" data-still={still}>
      <div className="red-print" aria-hidden>
        <svg viewBox="0 0 360 360" focusable="false">
          <circle cx="180" cy="180" r="166" fill="currentColor" />
          <circle cx="180" cy="180" r="151" fill="none" stroke="var(--red-paper)" strokeWidth="8" strokeDasharray="14 14" />
          {[0,72,144,216,288].map(angle => <ellipse key={angle} cx="180" cy="91" rx="29" ry="38" transform={`rotate(${angle} 180 180)`} fill="var(--red-paper)" />)}
          <circle cx="180" cy="180" r="27" fill="var(--red-paper)" />
        </svg>
      </div>
      <RedlineCommands />
      <div className="red-reel">
        <header className="red-reel-label"><span>02 / FEATURE</span><b>Now in rotation</b></header>
        {film ? <>
          <div className="red-window">
            <TmdbImage key={keyFor(film)} path={film.backdropPath ?? film.posterPath} size="w1280" width={1280} height={720}
              className="red-art" fetchPriority="high" alt="" fallback={<Film aria-hidden size={52} />} />
            {!still && change > 0 && <span key={change} className="red-swipe" aria-hidden />}
            <div className="red-film">
              <div aria-live="polite"><h1>{film.title}</h1>
                <p>{film.mediaType === "movie" ? "Film" : "Series"}{film.releaseYear ? " / " + film.releaseYear : ""}</p></div>
              <button className="red-open" type="button" aria-label={"Title details for " + film.title} onClick={() => open(film)}>
                Title details <ArrowRight size={21} aria-hidden />
              </button>
            </div>
          </div>
          {reel.length > 1 && <div className="red-selector" role="group" aria-label="Weekly trending titles">
            <button type="button" aria-label="Previous feature" onClick={() => step(-1)}><ChevronLeft size={20} aria-hidden /></button>
            {reel.map((item, i) => <button type="button" key={keyFor(item)} aria-label={item.title} aria-pressed={index === i} onClick={() => select(i)}>{number(i+1)}</button>)}
            <button type="button" aria-label="Next feature" onClick={() => step(1)}><ChevronRight size={20} aria-hidden /></button>
          </div>}
        </> : <p className="red-pending">Browse the catalogue or check the featured titles below.</p>}
      </div>
    </section>
    <div className="red-shelves">{children}</div>
  </div>;
}
