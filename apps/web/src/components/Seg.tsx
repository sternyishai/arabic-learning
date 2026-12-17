export interface SegOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

/** Pill-shaped segmented control */
export function Seg<T extends string>({ options, value, onChange, title }: {
  options: SegOption<T>[]; value: T; onChange: (v: T) => void; title?: string;
}) {
  return (
    <div className="seg" title={title}>
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? "on" : ""} disabled={o.disabled}
          onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
