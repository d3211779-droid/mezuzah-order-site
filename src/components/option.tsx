/**
 * The look shared by every "choose one" tile of the order screen (fill, fill depth, parchment, size).
 * Use it on the element right after a `peer sr-only` radio, with <OptionCheck /> after it, inside a
 * `relative` label.
 */
export const optionTile =
  "rounded-lg border border-line bg-paper transition hover:border-field peer-checked:border-gold-deep peer-checked:bg-tint peer-checked:ring-1 peer-checked:ring-gold-deep peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-deep";

/** Marks the chosen tile with a shape, so the choice does not depend on seeing the border colour. */
export function OptionCheck() {
  return (
    <span
      aria-hidden="true"
      className="absolute end-2 top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-gold-deep text-xs font-bold text-white peer-checked:flex"
    >
      ✓
    </span>
  );
}
