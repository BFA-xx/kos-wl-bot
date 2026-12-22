"use client";

/**
 * On or off. The knob stretches while it is pressed and springs back into
 * shape when it lands. It is a real checkbox, so labels, forms and keyboards
 * work as usual.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Leave out when it sits in a label with its own words. */
  label?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      className="kos-toggle"
    />
  );
}
