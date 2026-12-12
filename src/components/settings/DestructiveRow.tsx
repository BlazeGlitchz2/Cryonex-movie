import { useEffect, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

// two-step confirm; armed state is destructive intent and expires on its own
export function DestructiveRow({
  label,
  description,
  disabled,
  onConfirm,
}: {
  label: string;
  description: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) {
      return;
    }
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (armed && event.key === "Escape") {
      setArmed(false);
    }
  };

  return (
    <div
      onKeyDown={onKeyDown}
      className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between"
    >
      <div className="min-w-0">
        <p className="text-sm text-ink">{label}</p>
        <p className="mt-0.5 text-xs text-ink-dim">{description}</p>
      </div>
      <div className="shrink-0" aria-live="polite">
        <button
          type="button"
          disabled={disabled}
          data-action={armed ? "danger" : "secondary"}
          onBlur={() => setArmed(false)}
          aria-label={armed ? `Confirm ${label.toLowerCase()}` : label}
          onClick={() => {
            if (armed) {
              setArmed(false);
              onConfirm();
              return;
            }
            setArmed(true);
          }}
          className={`rounded-ctl border px-4 py-2 text-sm transition duration-[250ms] ease-in-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 max-lg:min-h-11 ${
            armed
              ? "border-red-400/40 bg-red-400/10 text-red-400"
              : "border-hairline text-ink-dim hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {armed ? "Confirm clear" : "Clear"}
        </button>
      </div>
    </div>
  );
}

export default DestructiveRow;
