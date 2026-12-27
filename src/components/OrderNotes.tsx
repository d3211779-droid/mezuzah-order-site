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
        {/* inline blocks: a narrow screen breaks between the facts, never inside one */}
        <span className="mx-2 inline-block">המחיר לבית המזוזה בלבד, כולל מע״מ</span>{" "}
        {cheapest && (
          <span className="mx-2 inline-block">
            {parchments.length === 1
              ? `${cheapest.name} בתוספת ${formatPrice(cheapest.priceAgorot)}`
              : `קלף בתוספת החל מ־${formatPrice(cheapest.priceAgorot)}`}
          </span>
        )}
      </p>
      <p>
        <span className="mx-2 inline-block">לתוך הבית או לכניסה מקורה ומוגנת</span>{" "}
        <span className="mx-2 inline-block">איסוף עצמי בתיאום מראש</span>
      </p>
    </div>
  );
}
