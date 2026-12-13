import {
  PRIMARY_PROVIDER_IDS,
  isPrimaryProvider,
} from "../store/useAppStore";
import type { StreamProvider } from "../types/media";

// Keep the primary pin first without reordering the viewer’s saved source list.
export function orderByPrimary(providers: StreamProvider[]): StreamProvider[] {
  const pinned = PRIMARY_PROVIDER_IDS.map((id) =>
    providers.find((provider) => provider.id === id),
  ).filter((provider): provider is StreamProvider => provider !== undefined);
  return [...pinned, ...providers.filter((provider) => !isPrimaryProvider(provider.id))];
}
