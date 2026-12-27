"use client";

import { useCatalog } from "@/lib/catalog/context";

/**
 * The two questions the order screen does not answer by itself. The parchment one appears only when
 * the live catalog offers a parchment, so this never promises something that cannot be ordered.
 */
export default function DesignInfo() {
  const { parchments } = useCatalog();
  const questions = [
    ...(parchments.length > 0
      ? [["המזוזה מגיעה עם קלף?", "לא. הקלף הוא תוספת בתשלום, ואפשר להוסיף אותו לאותה הזמנה."]]
      : []),
    ["אפשר להזמין כמה מזוזות שונות?", "כן. מעצבים כל מזוזה בנפרד, מוסיפים לסל ושולחים הזמנה אחת."],
  ];

  return (
    <section data-design-info aria-labelledby="faq-title" className="mx-auto max-w-6xl px-4 pb-12">
      <h2 id="faq-title" className="text-xl font-bold">
        שאלות נפוצות
      </h2>
      <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
        {questions.map(([question, answer]) => (
          <div key={question}>
            <dt className="font-semibold">{question}</dt>
            <dd className="mt-1 leading-7 text-brown-soft">{answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
