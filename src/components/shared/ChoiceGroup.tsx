import type { KeyboardEvent } from "react";

interface ChoiceGroupProps<T extends string> {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
}

export function ChoiceGroup<T extends string>({ label, value, options, onChange }: ChoiceGroupProps<T>) {
  function move(e: KeyboardEvent<HTMLDivElement>) {
    const choices = e.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    const from = options.findIndex((item) => item.id === value);
    const count = options.length;
    let next: number;
    switch (e.key) {
      case "ArrowLeft":
      case "ArrowUp": next = (from + count - 1) % count; break;
      case "ArrowRight":
      case "ArrowDown": next = (from + 1) % count; break;
      case "Home": next = 0; break;
      case "End": next = count - 1; break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
    onChange(options[next].id);
    choices[next]?.focus();
  }

  return (
    <div className="cx-choices" role="radiogroup" aria-label={label} onKeyDown={move}>
      {options.map((item) => (
        <button
          type="button"
          key={item.id}
          role="radio"
          aria-checked={value === item.id}
          tabIndex={value === item.id ? 0 : -1}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
