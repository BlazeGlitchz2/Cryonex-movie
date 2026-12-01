import { useEffect } from "react";
import { orderByPrimary } from "../services/serverOrder";
import type { StreamProvider } from "../types/media";

const MAX_WARM_ORIGINS = 8;

// warming DNS and TLS for the providers costs nothing and makes the first
// switch to each server feel instant instead of a cold handshake
export function useServerPreconnect(providers: StreamProvider[]): void {
  useEffect(() => {
    const origins = new Set<string>();
    for (const provider of orderByPrimary(providers)) {
      if (!provider.enabled) {
        continue;
      }
      for (const template of [provider.movieTemplate, provider.tvTemplate]) {
        try {
          origins.add(new URL(template).origin);
        } catch {
          // a malformed custom template simply gets no preconnect
        }
      }
      if (origins.size >= MAX_WARM_ORIGINS) {
        break;
      }
    }

    const added: HTMLLinkElement[] = [];
    for (const origin of origins) {
      for (const rel of ["preconnect", "dns-prefetch"]) {
        if (document.head.querySelector(`link[rel="${rel}"][href="${origin}"]`)) {
          continue;
        }
        const link = document.createElement("link");
        link.rel = rel;
        link.href = origin;
        document.head.appendChild(link);
        added.push(link);
      }
    }
    return () => {
      for (const link of added) {
        link.remove();
      }
    };
  }, [providers]);
}
