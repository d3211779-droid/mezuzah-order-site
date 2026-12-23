import type { Metadata } from "next";
import Link from "next/link";
import CustomDesignForm from "@/components/CustomDesignForm";
import SiteBar from "@/components/SiteBar";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "עיצוב אישי",
  description: "מזוזה עם לוגו של העסק, סמל, הקדשה או רעיון אישי – שלחו בקשה לבדיקה והצעת מחיר.",
};

/** "Request a quote" for a mezuzah that is not in the catalog. Independent of the catalog and the cart. */
export default function CustomDesignPage() {
  return (
    <main className="min-h-screen bg-cream text-brown">
      <SiteBar />
      <div className="mx-auto max-w-xl px-4 pb-16 pt-4">
        <Link href="/" className="inline-flex min-h-11 items-center font-medium text-gold-deep">
          ← חזרה לבחירת הדגמים
        </Link>
        <header className="pb-6 pt-2 text-center">
          <h1 className="text-3xl font-bold">עיצוב אישי</h1>
          <p className="mx-auto mt-3 leading-7 text-brown-soft">
            מזוזה עם לוגו של העסק, סמל, הקדשה או רעיון משלכם. שולחים בקשה, ואנחנו חוזרים אליכם לבדיקת העיצוב והצעת מחיר.
          </p>
        </header>
        <CustomDesignForm />
      </div>
      <SiteFooter />
    </main>
  );
}
