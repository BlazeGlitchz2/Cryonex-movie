import type { SyntheticEvent } from "react";

export const IMAGE_RETRY_DELAYS = [450, 1400, 4500];

// retry ladder for animated <motion.img> logo art that cannot use TmdbImage
export function retryImageElement(
  event: SyntheticEvent<HTMLImageElement>,
): void {
  const image = event.currentTarget;
  const attempt = Number(image.dataset.retry ?? "0");
  if (attempt >= IMAGE_RETRY_DELAYS.length) {
    image.style.visibility = "hidden";
    return;
  }
  image.dataset.retry = String(attempt + 1);
  const base = image.src.split("?")[0];
  window.setTimeout(() => {
    image.src = `${base}?retry=${attempt + 1}`;
  }, IMAGE_RETRY_DELAYS[attempt]);
}

// Warm the browser cache for art that is about to be shown, so scrollers and
// the hero reveal finished images instead of empty frames.
export function preloadImages(
  urls: ReadonlyArray<string | null | undefined>,
): void {
  const seen = new Set<string>();
  for (const url of urls) {
    if (!url || seen.has(url)) {
      continue;
    }
    seen.add(url);
    const image = new Image();
    // async decode keeps background cache warming off the main animation thread
    image.decoding = "async";
    image.src = url;
  }
}
