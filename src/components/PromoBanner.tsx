"use client";

import { useCatalog } from "@/lib/catalog/context";
import { promoTitle } from "@/lib/pricing";

/**
 * The quantity-promotion strip at the top of the order screen. The title is built from the real
 * numbers (regular model prices, threshold, promotion price), so it always matches what is charged.
 * Hidden when the promotion is off or would not lower any price.
 */
export default function PromoBanner() {
  const { promo, models } = useCatalog();
  const prices = models.flatMap((m) => (m.priceAgorot === null ? [] : [m.priceAgorot]));
  const title = promoTitle(promo, prices);
  if (!title || !promo) return null;

  return (
    <div className="px-4 pb-5">
      <div data-promo-banner className="mx-auto max-w-3xl rounded-2xl border border-gold-soft bg-[#fbf6ed] px-4 py-3 text-center">
        <p className="font-bold text-brown">{title}</p>
        {promo.subtitle && <p className="mt-0.5 text-sm text-brown-soft">{promo.subtitle}</p>}
      </div>
    </div>
  );
}
