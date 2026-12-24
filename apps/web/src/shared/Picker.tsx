import { Select } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";

export interface PickerOption {
  value: string;
  label: string;
}

/**
 * A dropdown drawn as a pill like <Seg>, with a styled menu instead of the browser's own.
 * Radix's Select (unstyled) does the keyboard, focus and screen-reader work; styles.css draws it.
 */
export function Picker({ options, value, onChange, dir, ariaLabel, className }: {
  options: PickerOption[]; value: string; onChange: (v: string) => void;
  dir?: "ltr" | "rtl"; ariaLabel?: string; className?: string;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange} dir={dir}>
      <Select.Trigger className={className ? `picker ${className}` : "picker"} aria-label={ariaLabel}>
        <Select.Value />
        <Select.Icon className="picker-chevron"><ChevronDown className="icon" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="picker-menu" position="popper" sideOffset={6} align="start">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item key={o.value} value={o.value} className="picker-item">
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator className="picker-check"><Check className="icon" /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
