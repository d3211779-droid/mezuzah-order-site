import Link from "next/link";

/**
 * Shown under the designs in step 1. It is NOT a product: it has no price, cannot be selected
 * and never goes into the cart - the whole row leads to the "request a quote" form.
 */
export default function CustomDesignCard() {
  return (
    <Link
      href="/custom-design"
      data-custom-design-card
      className="group mt-4 flex min-h-14 items-center justify-between gap-4 border-t border-line pt-4 text-sm leading-6"
    >
      <span>
        <strong className="block text-base">רוצים עיצוב משלכם?</strong>
        <span className="text-brown-soft">לוגו, סמל או רעיון: שלחו לנו ונבדוק יחד מה אפשר ליצור.</span>
      </span>
      <span className="shrink-0 font-semibold text-gold-deep underline underline-offset-4 group-hover:text-brown">
        לעיצוב אישי
      </span>
    </Link>
  );
}
