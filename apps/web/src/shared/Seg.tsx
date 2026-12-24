import type { ReactNode } from "react";

export interface SegOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  /** Spoken name, for icon-only labels */
  ariaLabel?: string;
}

/** Pill-shaped segmented control */
export function Seg<T extends string>({ options, value, onChange, title, className }: {
  options: SegOption<T>[]; value: T; onChange: (v: T) => void; title?: string; className?: string;
}) {
  return (
    <div className={className ? `seg ${className}` : "seg"} title={title}>
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? "on" : ""} disabled={o.disabled}
          aria-label={o.ariaLabel} aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
