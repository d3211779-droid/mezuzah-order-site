"use client";

import { useCatalog } from "@/lib/catalog/context";
import { formatPrice } from "@/lib/money";

/**
 * What a customer has to know before choosing: the price is for the mezuzah case only, where it
 * can hang, and how it is collected. The parchment part follows the live catalog.
 */
export default function OrderNotes() {
  const { parchments } = useCatalog();
  const cheapest = [...parchments].sort((a, b) => a.priceAgorot - b.priceAgorot)[0];

  return (
    <div data-order-notes className="mx-auto max-w-2xl px-4 pb-4 text-center text-sm leading-6 text-brown-soft">
      <p className="font-semibold text-brown">
        המחיר לבית המזוזה בלבד
        {cheapest &&
          (parchments.length === 1
            ? ` · ${cheapest.name} בתוספת ${formatPrice(cheapest.priceAgorot)}`
            : ` · קלף בתוספת החל מ־${formatPrice(cheapest.priceAgorot)}`)}
      </p>
      <p>לתוך הבית או לכניסה מקורה ומוגנת</p>
      <p>איסוף עצמי בתיאום מראש</p>
    </div>
  );
}
