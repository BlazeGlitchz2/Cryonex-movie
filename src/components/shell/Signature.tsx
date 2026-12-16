import { brandIdentities } from "./brandIdentity";
import { useSiteStyle } from "./siteStyleContext";
import "./site-brand.css";

export function Signature({ compact = false }: { compact?: boolean }) {
  const style = useSiteStyle();
  const { path, detail } = brandIdentities[style];
  return (
    <span className="scope-signature" data-brand={style}>
      <svg width="38" height="35" viewBox="0 0 48 44" fill="none" aria-hidden>
        <rect className="cx-brand-field" width="48" height="44" rx="9" />
        <path className="cx-brand-mark" d={path} fillRule="evenodd" />
        <path className="cx-brand-detail" d={detail} />
      </svg>
      {!compact && <span className="cx-brand-word">Cryonex</span>}
    </span>
  );
}
