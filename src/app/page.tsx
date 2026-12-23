import type { Metadata } from "next";
import { Suspense } from "react";
import CatalogSection, { CatalogLoading } from "@/components/CatalogSection";
import Header from "@/components/Header";
import PhotoStrip from "@/components/PhotoStrip";
import SiteBar from "@/components/SiteBar";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "מזוזות מעוצבות בהתאמה אישית",
  description: "מזוזות מודפסות בתלת־ממד, בעיצובים מיוחדים ובמגוון צבעים, עם אפשרות לכיתוב אישי. בוחרים דגם, צבע ומילוי ומזמינים.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** `/?model=<id>` starts with that model selected (old `/design?model=` links are redirected here). */
async function Builder({ searchParams }: { searchParams: SearchParams }) {
  const { model } = await searchParams;
  return <CatalogSection initialModelId={typeof model === "string" ? model : null} />;
}

/** The main page IS the order screen: choosing a mezuzah is the first thing customers see. */
export default function Home({ searchParams }: { searchParams: SearchParams }) {
  return (
    // the extra bottom space keeps the end of the page clear of the phone "add to cart" bar
    <main className="min-h-screen bg-cream text-brown max-lg:has-[[data-mobile-add-bar]]:pb-24">
      <SiteBar />
      <div className="mx-auto max-w-6xl">
        <Header />
        <PhotoStrip />
        {/* The catalog is read from Supabase per request, so it streams in behind Suspense. */}
        <Suspense fallback={<CatalogLoading />}>
          <Builder searchParams={searchParams} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
