import { useEffect, useState } from "react";
import { FastAverageColor } from "fast-average-color";

const fac = new FastAverageColor();

async function averageColor(url: string): Promise<string | null> {
  // separate cache slot so CORS-enabled reads never collide with <img> requests
  const corsUrl = `${url}${url.includes("?") ? "&" : "?"}fac=1`;
  const result = await fac.getColorAsync(corsUrl, {
    silent: true,
    crossOrigin: "anonymous",
    defaultColor: [7, 8, 10, 1],
  });
  return result.error ? null : result.hex;
}

// the measured color is only trusted while it belongs to the current url,
// so no reset write is needed when the artwork swaps or clears
export function useAverageColor(url: string | null): string | null {
  const [measured, setMeasured] = useState<{
    url: string;
    color: string | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!url) {
      return;
    }
    averageColor(url)
      .then((color) => {
        if (!cancelled) {
          setMeasured({ url, color });
        }
      })
      .catch(() => {
        // ambient spill is decorative, a failed read is skipped silently
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return measured?.url === url ? measured.color : null;
}
