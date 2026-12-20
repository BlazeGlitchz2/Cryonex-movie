import { ArrowUpRight, CirclePlay, Flame, History, Menu } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { withWatchPreview } from "../shared/catalogueUtils";
import { ThemeRouteIcon } from "./ThemeIcon";

const commands = [
  ["/", "Home"], ["/movies", "Movies"], ["/series", "TV Shows"], ["/anime", "Anime"],
  ["/my-list", "My List"], ["/new", "New & Popular"], ["/continue", "Continue Watching"], ["/settings", "Settings"],
] as const;

function CommandLinks({ inline, id }: { inline?: boolean; id?: string }) {
  const { search } = useLocation();
  function move(event: KeyboardEvent<HTMLElement>) {
    const stack = Array.from(event.currentTarget.querySelectorAll("a"));
    const current = stack.indexOf(document.activeElement as HTMLAnchorElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? stack.length - 1 :
      ["ArrowUp", "ArrowLeft"].includes(event.key) ? (current - 1 + stack.length) % stack.length :
        ["ArrowDown", "ArrowRight"].includes(event.key) ? (current + 1) % stack.length : null;
    if (next === null) return;
    event.preventDefault();
    stack[next]?.focus();
  }
  return <nav className="red-commands" aria-label={inline ? "Redline commands" : "Cryonex commands"} onKeyDown={move} id={id}>
    <ul>{(inline ? commands.slice(0, 6) : commands).map(([path,label], i) => <li key={path}>
      <NavLink end to={withWatchPreview(path, search)} className="red-command">
        <span className="red-command-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
        <span className="red-command-text">{label}</span>
        <ThemeRouteIcon path={path} size={19} fallback={path === "/new" ? Flame : path === "/continue" ? History : CirclePlay} />
        <ArrowUpRight className="red-command-arrow" aria-hidden size={18} />
      </NavLink>
    </li>)}</ul>
  </nav>;
}

export function RedlineCommands() {
  return <div className="red-choice">
    <div className="red-stack-label"><span>01 / CATALOGUE</span><strong>Choose your cut</strong></div>
    <CommandLinks inline />
  </div>;
}

export function RedlineMenu() {
  const id = useId();
  const location = useLocation();
  const [openedAt, setOpenedAt] = useState<string>();
  const open = openedAt === location.key;
  const trigger = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const menu = body.current;
    (menu?.querySelector<HTMLElement>('a[aria-current="page"]') ?? menu?.querySelector<HTMLElement>("a"))?.focus();
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu?.contains(event.target)) setOpenedAt(undefined);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return <div ref={body} className="red-menu"
    onBlur={(event) => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpenedAt(undefined); }}
    onKeyDown={(event) => {
      if (!open || event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      trigger.current?.focus();
      setOpenedAt(undefined);
    }}>
    <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} className="red-menu-trigger"
      ref={trigger} onClick={() => setOpenedAt(open ? undefined : location.key)}>
      <Menu size={19} aria-hidden /><span>Commands</span>
    </button>
    {open && <div className="red-menu-sheet"><CommandLinks id={id} /></div>}
  </div>;
}
