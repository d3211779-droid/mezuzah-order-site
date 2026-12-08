/**
 * How the fill sits in the mezuzah. The internal value is what the database stores
 * (`order_items.fill_depth`); the label is what people read. All three cost the same.
 */
export type FillDepth = "raised" | "flush" | "recessed";

export const FILL_DEPTHS: { id: FillDepth; label: string; description: string }[] = [
  { id: "raised", label: "בולט", description: "המילוי בולט מעל פני המזוזה" },
  { id: "flush", label: "שווה", description: "המילוי באותו גובה כמו פני המזוזה" },
  { id: "recessed", label: "שקוע", description: "המילוי שקוע מעט בתוך המזוזה" },
];

export const DEFAULT_FILL_DEPTH: FillDepth = "flush";

export function isFillDepth(value: unknown): value is FillDepth {
  return value === "raised" || value === "flush" || value === "recessed";
}

/** The Hebrew word for a stored value; null/unknown (no fill, or an order from before this existed) = null. */
export function fillDepthLabel(value: string | null | undefined): string | null {
  return FILL_DEPTHS.find((d) => d.id === value)?.label ?? null;
}
