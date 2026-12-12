export function Signature({ compact = false }: { compact?: boolean }) {
  return (
    <span className="scope-signature">
      <svg width="38" height="36" viewBox="0 0 42 40" fill="none" aria-hidden>
        <path fill="#8ee6f7" d="M37 9.6a18.7 18.7 0 1 0 0 20.8L30.4 26a10.8 10.8 0 1 1 0-12z"/>
        <path fill="#fff" d="M20.6 13a1.15 1.15 0 0 0-1.7 1v12a1.15 1.15 0 0 0 1.7 1l11-6a1.15 1.15 0 0 0 0-2z"/>
        <path fill="#fff" d="M4.4 11A18.7 18.7 0 0 1 37 9.6L30.4 14a10.8 10.8 0 0 0-19.5.9L4.4 11Z"/>
      </svg>
      {!compact && <span>Cryonex</span>}
    </span>
  );
}
