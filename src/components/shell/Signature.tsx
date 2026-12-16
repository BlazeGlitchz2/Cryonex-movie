import { brandIdentities, cryonexMark } from "./brandIdentity";
import { useSiteStyle } from "./siteStyleContext";
import "./site-brand.css";

export function Signature({ compact = false }: { compact?: boolean }) {
  const style = useSiteStyle();
  const { field, edge, highlight, radius } = brandIdentities[style];
  return (
    <span className="scope-signature" data-brand={style}>
      <svg width="38" height="36" viewBox="0 0 42 40" fill="none" aria-hidden>
        {style !== "screening" && <rect className="cx-brand-field" width="42" height="40" rx={radius} fill={field} />}
        <g transform={style === "screening" ? undefined : "translate(4 4) scale(.81)"}>
          <path className="cx-brand-mark" d={cryonexMark.arc} fill={edge} />
          <path className="cx-brand-detail" d={cryonexMark.play} fill={highlight} />
          <path className="cx-brand-cut" d={cryonexMark.cut} fill={highlight} />
        </g>
      </svg>
      {!compact && <span className="cx-brand-word">Cryonex</span>}
    </span>
  );
}
