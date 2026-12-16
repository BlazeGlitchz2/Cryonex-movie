import { useId } from "react";

// Miniature objects for the Y2K media desk. Draw to a 24px grid, not an outline font.
// The dark keyline, white glint and asymmetric perspective survive on the 21px phone dock.
type MediaGlyphName =
  | "home" | "movies" | "series" | "anime" | "list" | "search"
  | "settings" | "history" | "profile" | "menu" | "new"
  | "posters" | "scenes" | "dice"
  | "previous" | "next" | "play" | "details" | "save" | "saved";

function artwork(name: MediaGlyphName, foil: string, lens: string, warm: string) {
  switch (name) {
    case "home":
      return <>
        <circle cx="12" cy="12" r="10.5" fill={foil} />
        <g stroke="none">
          <path fill="#7adedc" d="M12 12 2 12Q2 8 4 6Z" />
          <path fill="#fff5b6" d="M12 12 4 6 6 4Z" />
          <path fill="#eca3df" d="M12 12 6 4 8 3Z" />
          <path fill="#fff" d="M12 12 14 2.3 18 4ZM12 12 21 16Q19 20 15 21.5Z" />
          <path fill="#ac86f6" d="M12 12 20.5 17 19 19Z" />
          <path fill="#72efdf" d="M12 12 19 19 16 21Z" />
        </g>
        <circle cx="12" cy="12" r="9.5" stroke="#fff" fill="none" strokeWidth=".65" />
        <circle cx="12" cy="12" r="4" fill={lens} />
        <circle cx="12" cy="12" r="1.9" fill="#172944" stroke="#fff" />
      </>;
    case "movies":
      return <g transform="rotate(-8 12 12)">
        <rect x="2" y="7" width="20" height="14" rx="2" fill={foil} />
        <path d="M2 8H22V11H2ZM2 4 22 2V5L2 7Z" fill="#152742" />
        <path d="M3 4 6 3.7 9 6.3 6 6.6ZM11 3.2 14 2.9 17 5.5 14 5.8ZM3 11 6 8H9L6 11ZM11 11 14 8H17L14 11Z" fill="white" stroke="none" />
        <rect x="4" y="12" width="16" height="7" rx="1" fill={lens} />
        <path d="M10 13V18L15 15.5Z" fill="#fff" strokeWidth=".6" />
      </g>;
    case "series":
      return <>
        <path d="m6 2 5 5 7-6M5 21H19" fill="none" strokeWidth="2" />
        <path d="m6 2 5 5 7-6" fill="none" stroke="#cadde8" strokeWidth=".8" />
        <rect x="1" y="6" width="22" height="14" rx="3" fill={foil} />
        <rect x="3" y="8" width="14" height="10" rx="2.5" fill={lens} />
        <path d="M4.5 13V10Q5 9 10 9Z" fill="white" opacity=".84" stroke="none" />
        <circle cx="20" cy="10" r="1.35" fill={warm} />
        <path d="M19 14H21M19 16H21" />
      </>;
    case "anime":
      return <g transform="rotate(10 12 12)">
        <path d="M5 3H20V21H4Q2 21 2 19V5Q2 3 5 3Z" fill={foil} />
        <path d="M2 18V5Q2 3 5 3L19 1V16L5 17Q3 17 2 18Z" fill={warm} />
        <path d="M5 4V16M5 19H18" fill="none" stroke="#773127" />
        <path d="m12 4 1.6 4 4-.3-3 2.8 1 4-3.7-2-3.7 2 1.1-4-3-2 4.2-.5Z" fill="white" stroke="#8f3612" strokeWidth=".65" />
      </g>;
    case "list":
      return <>
        <path d="M2 19 1 5Q1 4 3 4H9L11 6H20V19Z" fill={warm} />
        <path d="M5 14V7L19 5V14Z" fill={foil} />
        <path d="m2 19 2-9h19l-2 9q-.3 1.5-2 1.5H4Q2 20.5 2 19Z" fill={warm} />
        <path d="M14 10 13 18 16 16 18 18 19 10Z" fill={lens} />
      </>;
    case "save":
    case "saved":
      return <>
        <path d="M5 2H19V22L12 17.5 5 22Z" fill={name === "save" ? foil : warm} />
        <path d="M6 3H18V9L6 13Z" stroke="none" fill="#fff" opacity=".41" />
        <path d={name === "save" ? "M12 6V14M8 10H16" : "M8 10 11 13 16 7"} strokeWidth="2.25" fill="none" />
      </>;
    case "search":
      return <>
        <path d="m15 12 7 7q2 2-2 4l-8-8Z" fill={warm} />
        <path d="m14 14 6 5" stroke="#fff1ae" />
        <circle cx="9.5" cy="9.5" r="8.5" fill={foil} />
        <circle cx="9.5" cy="9.5" r="6.3" fill={lens} />
        <path d="M5 10Q5 5 10 5" stroke="#fff" strokeWidth="1.6" fill="none" />
      </>;
    case "settings":
      return <>
        <path d="M10 1H14L15 4 18 5 20 4 22 7 20 10 23 11V15L20 16 21 19 18 21 15 20 14 23H10L9 20 6 21 3 19 4 16 1 15V11L4 10 2 7 5 4 7 5 9 4Z" fill={foil} />
        <circle cx="12" cy="12" r="6.8" fill="#243856" />
        <circle cx="12" cy="12" r="5.2" fill={lens} stroke="#d4faff" />
        <path d="M12 11 15 8.5" stroke="#fff" strokeWidth="1.8" />
      </>;
    case "history":
      return <>
        <circle cx="12" cy="12" r="10.5" fill={foil} />
        <circle cx="12" cy="12" r="8" fill="#e7faff" />
        <path d="M12 6V12L17 15" strokeWidth="1.8" fill="none" />
        <circle cx="12" cy="12" r="1.4" fill={warm} />
        <path d="M2 11 8 15 2 19Z" fill={lens} />
      </>;
    case "profile":
      return <>
        <path d="M10 12Q2 13 2 20Q11 25 22 20Q22 13 14 12" fill={lens} />
        <path d="M8 13 12 18 16 13" fill={foil} />
        <ellipse cx="12" cy="7" rx="5.5" ry="6" fill={warm} />
      </>;
    case "menu":
      return <>
        <rect x="2" y="2.5" width="20" height="19" rx="3" fill={foil} />
        <path d="M5 6H19V9H5ZM5 11H19V13H5ZM5 15H19V18H5Z" fill={lens} />
      </>;
    case "new":
      return <path d="M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z" fill={warm} />;
    case "dice":
      return <g transform="rotate(-12 12 12)">
        <path d="M2 6 12 2 22 6 12 11Z" fill={foil} />
        <path d="M2 6 12 11V22L2 17Z" fill={lens} />
        <path d="M22 6 12 11V22L22 17Z" fill={warm} />
        <g fill="#092442" stroke="none">
          <ellipse cx="12" cy="6.3" rx="1.8" ry="1.2" />
          <circle cx="15" cy="12" r="1.25" /><circle cx="19" cy="15.5" r="1.25" />
        </g>
        <g fill="#fff" stroke="none">
          <circle cx="5" cy="10.5" r="1.15" /><circle cx="7" cy="14" r="1.15" />
          <circle cx="9" cy="17.5" r="1.15" />
        </g>
      </g>;
    case "posters":
      return <>
        <rect x="2" y="1" width="9" height="10" rx="1.5" fill={warm} />
        <rect x="13" y="1" width="9" height="10" rx="1.5" fill={foil} />
        <rect x="2" y="13" width="9" height="10" rx="1.5" fill={foil} />
        <rect x="13" y="13" width="9" height="10" rx="1.5" fill={lens} />
      </>;
    case "scenes":
      return <>
        <rect x="1" y="4" width="22" height="16" rx="2" fill={foil} />
        <rect x="3" y="6" width="18" height="12" rx="1.5" fill={lens} />
        <path d="M4 16 9 10 12 14 15 12 20 16Z" fill="#dffbff" stroke="none" />
        <circle cx="16.5" cy="9" r="1.8" fill={warm} stroke="none" />
      </>;
    case "previous":
    case "next":
      return <g transform={name === "previous" ? "translate(24 0) scale(-1 1)" : undefined}>
        <path d="M3 4 16 12 3 20ZM17 4H21V20H17Z" fill={foil} />
        <path d="M4 6 13 11H4ZM18 5H20V11H18Z" fill="#fff" stroke="none" />
      </g>;
    case "play":
      return <><path d="M5 2 22 12 5 22Z" fill={foil} /><path d="M6 4 18 11H6Z" stroke="none" fill="white" /></>;
    case "details":
      return <><circle cx="12" cy="12" r="10" fill={lens} /><path stroke="#fff" strokeWidth="2.8" d="M12 6V8M12 10V18" /></>;
  }
}

export function MediaGlyph({ name, size = 24, className, navRole }: {
  name: MediaGlyphName; size?: number; className?: string; navRole?: string;
}) {
  const uid = useId();
  return <svg className={`media-glyph ${className || ""}`} data-glyph-role={navRole} data-media-icon={name}
    width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id={uid + "foil"} x2="22%" y2="100%">
        <stop stopColor="#ffffff" /><stop offset=".38" stopColor="#eaf8ff" /><stop offset=".53" stopColor="#96aebf" /><stop offset=".92" stopColor="#f4fbff" /><stop offset="1" stopColor="#91acc9" />
      </linearGradient>
      <radialGradient id={uid + "lens"} fx=".32" fy=".24" r=".73">
        <stop stopColor="#e8ffff" /><stop offset=".36" stopColor="#2fe8ff" /><stop offset=".73" stopColor="#0478d1" /><stop offset="1" stopColor="#062455" />
      </radialGradient>
      <linearGradient id={uid + "warm"} x2="30%" y2="100%">
        <stop stopColor="#fffbd8" /><stop offset=".39" stopColor="#ffda5d" /><stop offset=".75" stopColor="#ff9935" /><stop offset="1" stopColor="#dd622e" />
      </linearGradient>
    </defs>
    <g stroke="#142a43" strokeWidth="1.1" strokeLinejoin="round">
      {artwork(name, "url(#" + uid + "foil)", "url(#" + uid + "lens)", "url(#" + uid + "warm)")}
    </g>
  </svg>;
}
