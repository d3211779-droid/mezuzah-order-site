import { DEFAULT_FILL_DEPTH, type FillDepth } from "@/lib/catalog/fill-depth";
import type { Catalog, Color, Fill, Model, Parchment } from "@/lib/catalog/types";
import { priceCart } from "@/lib/pricing";
import type { CartLine } from "./store";

export type LineProblem = "model" | "price" | "color" | "fill" | "fill-color" | "fill-not-allowed" | "parchment";

export type ResolvedLine = {
  line: CartLine;
  model: Model | null;
  bodyColor: Color | null;
  fill: Fill | null;
  fillColor: Color | null;
  /**
   * How the fill sits - what is shown and what is sent with the order. null = no fill, or the
   * database does not know fill depth yet (supabase/fill-options.sql not run).
   */
  fillDepth: FillDepth | null;
  parchment: Parchment | null;
  /** Current catalog prices in agorot - for DISPLAY only. The database prices the real order. */
  /** Regular price of one mezuzah (before the quantity promotion). */
  modelPriceAgorot: number | null;
  /** Price of one mezuzah after the quantity promotion (= modelPriceAgorot when it does not apply). */
  mezuzahPriceAgorot: number | null;
  /** Surcharge of the chosen parchment (null = no parchment). Already included in unitPriceAgorot. */
  parchmentPriceAgorot: number | null;
  /** Mezuzah (after the promotion) + parchment, per unit. */
  unitPriceAgorot: number | null;
  lineTotalAgorot: number | null;
  /** Set when the line cannot be ordered any more (it must be removed first). */
  problem: LineProblem | null;
};

export const PROBLEM_TEXT: Record<LineProblem, string> = {
  model: "הדגם הזה כבר לא זמין.",
  price: "המחיר של הדגם הזה אינו זמין כרגע.",
  color: "צבע הגוף שנבחר כבר לא זמין.",
  fill: "סוג המילוי שנבחר כבר לא זמין.",
  "fill-color": "צבע המילוי שנבחר כבר לא זמין.",
  "fill-not-allowed": "הדגם הזה כבר לא מאפשר מילוי.",
  parchment: "הקלף שנבחר כבר לא זמין.",
};

export type ResolvedCart = {
  items: ResolvedLine[];
  totalAgorot: number;
  hasProblems: boolean;
  /** Orderable mezuzahs in the cart (parchments are not counted). */
  units: number;
  /** The quantity promotion applies to this cart. */
  promoActive: boolean;
};

/**
 * Matches the saved cart against the live catalog (what is still orderable, at what price).
 * Prices follow src/lib/pricing.ts - the same rule the database applies to the real order: the
 * quantity promotion counts every orderable mezuzah in the cart, and parchments are added at
 * their full price.
 */
export function resolveCart(lines: CartLine[], catalog: Catalog): ResolvedCart {
  const checked = lines.map((line) => {
    const model = catalog.models.find((m) => m.id === line.modelId) ?? null;
    const bodyColor = catalog.colors.find((c) => c.id === line.bodyColorId) ?? null;
    const fill = catalog.fills.find((f) => f.id === line.fillType) ?? null;
    const fillColor = line.fillType === "single" ? (catalog.colors.find((c) => c.id === line.fillColorId) ?? null) : null;

    const parchment = line.parchmentId ? (catalog.parchments.find((p) => p.id === line.parchmentId) ?? null) : null;

    let problem: LineProblem | null = null;
    if (!model) problem = "model";
    else if (model.priceAgorot === null) problem = "price";
    else if (!bodyColor) problem = "color";
    else if (!fill) problem = "fill";
    else if (line.fillType === "single" && !model.allowsFill) problem = "fill-not-allowed";
    else if (line.fillType === "single" && !fillColor) problem = "fill-color";
    else if (line.parchmentId && !parchment) problem = "parchment";

    const modelPriceAgorot = problem === null && model ? model.priceAgorot : null;
    const parchmentPriceAgorot = modelPriceAgorot !== null && parchment ? parchment.priceAgorot : null;
    return { line, model, bodyColor, fill, fillColor, parchment, problem, modelPriceAgorot, parchmentPriceAgorot };
  });

  // Only orderable lines are priced and counted (a cart with a problem cannot be sent anyway).
  const orderable = checked.flatMap((c) =>
    c.modelPriceAgorot === null ? [] : [{ c, priced: { modelPriceAgorot: c.modelPriceAgorot, parchmentPriceAgorot: c.parchmentPriceAgorot, quantity: c.line.quantity } }],
  );
  const price = priceCart(
    orderable.map((o) => o.priced),
    catalog.promo,
  );
  const byLine = new Map(orderable.map((o, i) => [o.c, price.lines[i]]));

  const items = checked.map((c): ResolvedLine => {
    const p = byLine.get(c) ?? null;
    return {
      line: c.line,
      model: c.model,
      bodyColor: c.bodyColor,
      fill: c.fill,
      fillColor: c.fillColor,
      fillDepth: c.line.fillType === "single" && catalog.fillOptionsEnabled ? (c.line.fillDepth ?? DEFAULT_FILL_DEPTH) : null,
      parchment: c.parchment,
      modelPriceAgorot: c.modelPriceAgorot,
      mezuzahPriceAgorot: p ? p.mezuzahAgorot : null,
      parchmentPriceAgorot: c.parchmentPriceAgorot,
      unitPriceAgorot: p ? p.unitAgorot : null,
      lineTotalAgorot: p ? p.totalAgorot : null,
      problem: c.problem,
    };
  });

  return {
    items,
    totalAgorot: price.totalAgorot,
    hasProblems: items.some((i) => i.problem !== null),
    units: price.units,
    promoActive: price.promoActive,
  };
}
