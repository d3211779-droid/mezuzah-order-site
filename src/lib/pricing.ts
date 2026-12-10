import { formatPrice } from "@/lib/money";

/**
 * The quantity promotion ("opening promotion"), edited in the admin panel (Settings) and stored
 * in `site_settings`. THE SAME RULE runs in the database (create_cart_order in
 * supabase/opening-promo.sql), which is what really prices an order; this copy only shows the
 * customer the price they will be charged.
 *
 *   - A mezuzah costs its model's regular price.
 *   - When the order holds at least `minQuantity` mezuzahs in total (all cart lines together,
 *     whatever the model / colour / text / fill), every mezuzah costs the LOWER of its regular
 *     price and `unitPriceAgorot`. The promotion never raises a price.
 *   - A parchment is not counted and never discounted: its full price is added on top.
 */
export type Promo = {
  enabled: boolean;
  /** Total number of mezuzahs that switches the promotion on (2..100). */
  minQuantity: number;
  /** Price of one mezuzah while the promotion is on, in whole agorot. */
  unitPriceAgorot: number;
  /** The small line under the promotion title (free text from the admin panel; may be empty). */
  subtitle: string;
};

/** Column names in `site_settings`. */
export const PROMO_COLUMNS = "promo_enabled, promo_min_quantity, promo_unit_price_agorot, promo_subtitle";

export const PROMO_MIN_QUANTITY_RANGE = { min: 2, max: 100 } as const;
export const PROMO_SUBTITLE_MAX = 200;

/**
 * Reads the promotion from a `site_settings` row. Returns null when the columns are not there
 * (supabase/opening-promo.sql not run yet) or the values are not valid: the site then simply has
 * no promotion, exactly like the database at that point.
 */
export function parsePromo(row: unknown): Promo | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const min = r.promo_min_quantity;
  const price = r.promo_unit_price_agorot;
  if (
    typeof r.promo_enabled !== "boolean" ||
    typeof min !== "number" ||
    !Number.isInteger(min) ||
    min < PROMO_MIN_QUANTITY_RANGE.min ||
    min > PROMO_MIN_QUANTITY_RANGE.max ||
    typeof price !== "number" ||
    !Number.isInteger(price) ||
    price < 1 ||
    price > 1_000_000
  ) {
    return null;
  }
  return {
    enabled: r.promo_enabled,
    minQuantity: min,
    unitPriceAgorot: price,
    subtitle: typeof r.promo_subtitle === "string" ? r.promo_subtitle.trim() : "",
  };
}

/** True when the promotion applies to an order of `units` mezuzahs. */
export function isPromoActive(promo: Promo | null, units: number): promo is Promo {
  return !!promo && promo.enabled && units >= promo.minQuantity;
}

/** Price of one mezuzah (without parchment) in an order of `units` mezuzahs. */
export function mezuzahPrice(regularAgorot: number, promo: Promo | null, units: number): number {
  return isPromoActive(promo, units) ? Math.min(regularAgorot, promo.unitPriceAgorot) : regularAgorot;
}

export type PricedLine = {
  /** Regular price of one mezuzah of the line. */
  modelPriceAgorot: number;
  /** null = no parchment. */
  parchmentPriceAgorot: number | null;
  quantity: number;
};

export type CartPrice = {
  /** Mezuzahs in the order (parchments are not counted). */
  units: number;
  promoActive: boolean;
  lines: { mezuzahAgorot: number; unitAgorot: number; totalAgorot: number }[];
  totalAgorot: number;
};

/** Prices a whole order exactly like create_cart_order does. */
export function priceCart(lines: PricedLine[], promo: Promo | null): CartPrice {
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);
  const priced = lines.map((l) => {
    const mezuzahAgorot = mezuzahPrice(l.modelPriceAgorot, promo, units);
    const unitAgorot = mezuzahAgorot + (l.parchmentPriceAgorot ?? 0);
    return { mezuzahAgorot, unitAgorot, totalAgorot: unitAgorot * l.quantity };
  });
  return {
    units,
    promoActive: isPromoActive(promo, units),
    lines: priced,
    totalAgorot: priced.reduce((sum, l) => sum + l.totalAgorot, 0),
  };
}

/**
 * The promotion title, built from the real numbers so it can never disagree with the prices:
 * "מבצע פתיחה – מזוזה ב-60 ₪ | 3 ומעלה ב-50 ₪ ליחידה". If the models do not all cost the same,
 * it says "החל מ-". null = nothing to show (promotion off, no prices, or it would not save anything).
 */
export function promoTitle(promo: Promo | null, regularPrices: number[]): string | null {
  if (!promo || !promo.enabled || !regularPrices.length) return null;
  const lowest = Math.min(...regularPrices);
  if (promo.unitPriceAgorot >= Math.max(...regularPrices)) return null;
  const regular = regularPrices.every((p) => p === lowest) ? `ב-${formatPrice(lowest)}` : `החל מ-${formatPrice(lowest)}`;
  return `מבצע פתיחה – מזוזה ${regular} | ${promo.minQuantity} ומעלה ב-${formatPrice(promo.unitPriceAgorot)} ליחידה`;
}

/** The note in the cart: one mezuzah before the promotion, or the promotion is on. */
export function promoCartNote(promo: Promo | null, units: number): { kind: "almost" | "active"; text: string } | null {
  if (!promo || !promo.enabled || units < 1) return null;
  const price = formatPrice(promo.unitPriceAgorot);
  if (units >= promo.minQuantity) return { kind: "active", text: `מבצע הכמות הופעל – ${price} לכל מזוזה.` };
  const missing = promo.minQuantity - units;
  if (missing === 1) {
    return { kind: "almost", text: `הוסיפו עוד מזוזה אחת וקבלו מחיר של ${price} ליחידה על כל המזוזות בסל.` };
  }
  return null;
}
