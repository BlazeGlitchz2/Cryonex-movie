import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Film } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { fetchAnime, fetchHomeCataloguePage } from "../../services/tmdb";
import type { UIStyle } from "../../store/cinema";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { standardQueryOptions } from "../shared/catalogueUtils";
import TmdbImage from "../shared/TmdbImage";
import { useSiteStyle } from "../shell/siteStyleContext";
import { CatalogueEnd } from "./CatalogueEnd";
import { discoveryRows, nextQueue, startQueue, titleKey } from "./discoveryRows";
import "./home-discovery.css";

const num = (n: number) => String(n).padStart(2, "0");
const format = (item: MediaItem) => item.mediaType === "movie" ? "Film" : "Series";

// Keep the canvas scroll height and the horizontal position of each shelf,
// but don't retain thousands of full title cards or image watchdogs.
function ShelfWindow({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);
  const x = useRef(0);
  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSpace(0);
      } else if (!node.contains(document.activeElement)) {
        const strip = node.querySelector(".flow-strip");
        if (strip) x.current = strip.scrollLeft;
        setSpace(entry.boundingClientRect.height);
      }
    }, { root: document.getElementById("canvas-scroll"), rootMargin: "1200px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const strip = root.current?.querySelector(".flow-strip");
    if (strip && x.current) strip.scrollLeft = x.current;
  }, [space]);
  return <div className="flow-window" ref={root} style={space ? { height: space } : undefined}>
    {!space && children}
  </div>;
}

function controls(style: UIStyle) {
  return style !== "guide" && style !== "index" && style !== "mosaic" && style !== "quick";
}

function rowCount(style: UIStyle) {
  return style === "y2k" ? 5 : style === "after-hours" ? 3 : 1;
}

function GenreShelf({ name, items, look }: { name: string; items: MediaItem[]; look: UIStyle }) {
  const id = useId();
  const strip = useRef<HTMLDivElement>(null);
  const open = useUIStore((s) => s.openDetail);
  const still = useAppStore((s) => s.cinema.still);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [artLimit, setArtLimit] = useState(rowCount(look) * 2);
  const [selected, setSelected] = useState("");
  const playlist = look === "y2k";
  const selectedItem = items.find((item) => titleKey(item) === selected) ?? items[0];
  const numbered = playlist || look === "index" || look === "after-hours";
  const scroll = controls(look);
  useEffect(() => {
    const el = strip.current;
    if (!el || !scroll) return;
    function detect() {
      if (!el) return;
      // Follow the visible columns, not the upstream page size. The first
      // lounge item can span two columns, so measure actual child positions.
      const end = el.scrollLeft + el.clientWidth + 360;
      let limit = 0;
      for (const tile of el.children) {
        if (tile instanceof HTMLElement && tile.offsetLeft > end) break;
        limit++;
      }
      setArtLimit((current) => Math.max(current, limit));
      const left = el.scrollLeft > 1;
      const right = el.scrollWidth > el.clientWidth + el.scrollLeft + 2;
      setEdges((current) => current.left === left && current.right === right ? current : { left, right });
    }
    detect();
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(detect) : null;
    resize?.observe(el);
    el.addEventListener("scroll", detect, { passive: true });
    return () => {
      resize?.disconnect();
      el.removeEventListener("scroll", detect);
    };
  }, [scroll, items.length]);

  function step(sign: number) {
    const el = strip.current;
    if (!el) return;
    el.scrollBy({ left: sign * el.clientWidth * .92, behavior:
      still || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !scroll) return;
    const rows = rowCount(look);
    const delta = event.key === "ArrowRight" ? rows : event.key === "ArrowLeft" ? -rows :
      rows > 1 && event.key === "ArrowDown" ? 1 : rows > 1 && event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    const tiles = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".flow-card"));
    const at = tiles.indexOf(event.target as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    tiles[Math.min(tiles.length - 1, Math.max(0, at + delta))]?.focus();
  }

  return <section className="flow-shelf" aria-labelledby={id}>
    <div className="flow-head">
      <h2 id={id}>{name}</h2>
      {(edges.left || edges.right) && <div className="flow-arrows">
        <button type="button" aria-label={"Previous titles in " + name} disabled={!edges.left} onClick={() => step(-1)}>
          <ChevronLeft size={19} aria-hidden />
        </button>
        <button type="button" aria-label={"Next titles in " + name} disabled={!edges.right} onClick={() => step(1)}>
          <ChevronRight size={19} aria-hidden />
        </button>
      </div>}
    </div>
    <div className="flow-body">
      {playlist && <button type="button" className="flow-monitor" onClick={() => open(selectedItem)}
        aria-label={"Details for " + selectedItem.title}>
        <TmdbImage path={selectedItem.backdropPath || selectedItem.posterPath} size="w780" width={780} height={439}
          fallback={<Film size={40} aria-hidden />} />
        <span>{selectedItem.title}</span>
      </button>}
      <div className="flow-strip" ref={strip} onKeyDown={onKey}>
        {items.map((item, index) => {
          const key = titleKey(item);
          const wide = ["horizon","screening","journal","guide","after-hours","mosaic","y2k","redline","softform"].includes(look)
            || (look === "cinema-lounge" && index === 0);
          return <button key={key} type="button" className="flow-card" data-title={key}
            aria-label={"Open details for " + item.title} title={item.title}
            data-current={playlist && item === selectedItem ? "true" : undefined}
            onFocus={playlist ? () => setSelected(key) : undefined}
            onPointerEnter={playlist ? (event) => { if (event.pointerType === "mouse") setSelected(key); } : undefined}
            onClick={() => open(item)}>
            {numbered && <span className="flow-number" aria-hidden>{num(index + 1)}</span>}
            <span className="flow-art">
              {(!scroll || index < artLimit) && <TmdbImage path={wide ? item.backdropPath || item.posterPath : item.posterPath || item.backdropPath}
                size={wide && !playlist ? "w500" : "w342"} width={wide ? 500 : 342} height={wide ? 281 : 513}
                fetchPriority="low" deferOffscreen fallback={<Film size={20} aria-hidden />} />}
            </span>
            <span className="flow-caption">
              <strong>{item.title}</strong>
              <span className="flow-meta">{format(item)}{item.releaseYear ? " · " + item.releaseYear : ""}</span>
              {look === "journal" && item.overview && <span className="flow-notes">{item.overview}</span>}
            </span>
          </button>;
        })}
      </div>
    </div>
  </section>;
}

type Props = { featured: MediaItem[]; renderList?: (items: MediaItem[]) => ReactNode };

function Results({ featured, renderList }: Props) {
  const look = useSiteStyle();
  const hidden = useAppStore((s) => s.taste.hidden);
  const query = useInfiniteQuery({
    ...standardQueryOptions,
    queryKey: ["home-discovery"],
    initialPageParam: startQueue,
    refetchOnMount: false,
    refetchOnReconnect: false,
    queryFn: async ({ pageParam: [{ source, page }], signal }) => {
      const data = source.anime
        ? await fetchAnime({ mediaType: source.mediaType, page }, signal)
        : await fetchHomeCataloguePage({ mediaType: source.mediaType, genre: source.genre, page }, signal);
      return { ...data, source };
    },
    getNextPageParam: (last, _pages, queue) => nextQueue(last, queue),
  });
  const { rows, automatic } = useMemo(() =>
    discoveryRows(query.data?.pages ?? [], [...hidden, ...featured]), [query.data, hidden, featured]);
  return <>
    {rows.map(({ source, page, items }) =>
      <ShelfWindow key={source.title + ":" + page}>
        {renderList ? <>
          <h2 className="bar-menu-label">{source.title}</h2>
          {renderList(items)}
        </> : <GenreShelf name={source.title} items={items} look={look} />}
      </ShelfWindow>
    )}
    {query.data ?
      <div className="flow-tail" data-auto={automatic && !query.isFetchNextPageError && typeof IntersectionObserver !== "undefined"}>
        <CatalogueEnd hasNext={query.hasNextPage} fetching={query.isFetchingNextPage} automatic={automatic}
          error={query.isFetchNextPageError ? "Could not load the next collection." : null}
          pageCount={query.data.pages.length}
          load={() => { if (!query.isFetching && query.hasNextPage) void query.fetchNextPage({ cancelRefetch: false }); }} />
      </div> : query.isError ?
        <div className="flow-tail"><button type="button" onClick={() => void query.refetch()}>Retry loading collections</button></div>
        : <p role="status">Loading titles…</p>}
  </>;
}

export function HomeMovieFeed(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState(typeof IntersectionObserver === "undefined");
  const look = useSiteStyle();
  useEffect(() => {
    if (!root.current || requested) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setRequested(true);
    }, { root: document.getElementById("canvas-scroll"), rootMargin: "0px 0px 475px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [requested]);
  return <div id="home-movie-feed" className="cx-flow" data-look={look} ref={root}>
    {requested ? <Results {...props} /> :
      <button type="button" className="flow-manual" onClick={() => setRequested(true)}>Show more titles</button>}
  </div>;
}
