import Link from "next/link";

/**
 * Shown under the models in step 1. It is NOT a product: it has no price, cannot be selected
 * and never goes into the cart - it only leads to the "request a quote" form.
 */
export default function CustomDesignCard() {
  return (
    <aside
      data-custom-design-card
      aria-labelledby="custom-design-card-title"
      className="mt-3 flex flex-col gap-4 rounded-2xl border-2 border-dashed border-gold bg-[#fbf6ed] p-4 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="min-w-0">
        <h3 id="custom-design-card-title" className="text-lg font-bold">
          עיצוב אישי
        </h3>
        <p className="mt-1 text-sm leading-6 text-brown-soft sm:text-base sm:leading-7">
          רוצים מזוזה עם לוגו של העסק, סמל או עיצוב משלכם? שלחו לנו את הרעיון ונבדוק יחד מה אפשר ליצור.
        </p>
      </div>
      <Link
        href="/custom-design"
        className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border-2 border-gold bg-white px-6 font-bold text-gold-deep transition hover:bg-gold hover:text-white"
      >
        לעיצוב אישי
      </Link>
    </aside>
  );
}
