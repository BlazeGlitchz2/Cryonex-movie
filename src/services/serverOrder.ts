import {
  PRIMARY_PROVIDER_IDS,
  isPrimaryProvider,
} from "../store/useAppStore";
import type { StreamProvider } from "../types/media";

// primary pair always leads, the rest keeps the owner's stored order
export function orderByPrimary(providers: StreamProvider[]): StreamProvider[] {
  const pinned = PRIMARY_PROVIDER_IDS.map((id) =>
    providers.find((provider) => provider.id === id),
  ).filter((provider): provider is StreamProvider => provider !== undefined);
  return [...pinned, ...providers.filter((provider) => !isPrimaryProvider(provider.id))];
}
