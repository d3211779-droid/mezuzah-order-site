"use client";

import type { ReactNode } from "react";
import { useCatalog } from "@/lib/catalog/context";

/**
 * The product information that used to be on the separate home page, now under the order screen
 * (the order itself comes first). What depends on the shop - whether a parchment is offered - is
 * read from the live catalog, so this never promises something the order screen cannot do.
 */

const sectionClass = "mx-auto max-w-6xl px-4 py-10 md:py-12";

function SectionTitle({ id, children, sub }: { id: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6 text-center md:mb-8">
      <h2 id={id} className="text-2xl font-bold md:text-3xl">
        {children}
      </h2>
      {sub && <p className="mx-auto mt-2 max-w-2xl leading-7 text-brown-soft">{sub}</p>}
    </div>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

function Faq({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details data-faq className="group rounded-2xl border border-line bg-white px-5 py-1 shadow-sm open:pb-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-start font-bold marker:hidden [&::-webkit-details-marker]:hidden">
        <h3 className="text-base font-bold md:text-lg">{question}</h3>
        <span aria-hidden="true" className="shrink-0 text-2xl leading-none text-gold-deep transition group-open:rotate-45">
          +
        </span>
      </summary>
      <p className="leading-7 text-brown-soft">{children}</p>
    </details>
  );
}

export default function DesignInfo() {
  const { parchments } = useCatalog();
  const hasParchment = parchments.length > 0;

  return (
    <div data-design-info className="border-t border-line">
      {/* ------------------------------------------------------------ why */}
      <section aria-labelledby="fit-title" className={sectionClass}>
        <SectionTitle
          id="fit-title"
          sub={
            <>
              בחרו את הדגם שאתם אוהבים, את צבע המזוזה, את צבע המילוי והוסיפו כיתוב אישי.
              {hasParchment && (
                <>
                  <br />
                  אפשר גם להוסיף קלף ישירות להזמנה ולקבל הכול יחד.
                </>
              )}
            </>
          }
        >
          מזוזה שמתאימה בדיוק לבית שלכם
        </SectionTitle>
        <h3 className="mb-4 text-center text-lg font-bold text-gold-deep">למה לבחור במזוזה שלנו?</h3>
        <ul className={`grid gap-4 ${hasParchment ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          <li className="rounded-3xl border border-line bg-white p-6 shadow-sm">
            <Icon>
              <path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z" />
              <path d="M14 7l3 3" />
            </Icon>
            <h4 className="text-lg font-bold">עיצוב אישי</h4>
            <p className="mt-1 leading-7 text-brown-soft">בחרו דגם, צבע וכיתוב והפכו כל מזוזה לאישית ומיוחדת.</p>
          </li>
          <li className="rounded-3xl border border-line bg-white p-6 shadow-sm">
            <Icon>
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
              <path d="M12 12l8-4.5M12 12L4 7.5M12 12v9" />
            </Icon>
            <h4 className="text-lg font-bold">מיוצר במיוחד עבורכם</h4>
            <p className="mt-1 leading-7 text-brown-soft">כל מזוזה מודפסת בתלת־ממד בהתאם לבחירה שלכם.</p>
          </li>
          {hasParchment && (
            <li data-info-parchment className="rounded-3xl border border-line bg-white p-6 shadow-sm">
              <Icon>
                <path d="M7 4h9a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2z" />
                <path d="M9 9h6M9 13h6" />
              </Icon>
              <h4 className="text-lg font-bold">אפשרות להוסיף קלף</h4>
              <p className="mt-1 leading-7 text-brown-soft">אפשר לבחור קלף מתאים כחלק מההזמנה, בלי לחפש בנפרד.</p>
            </li>
          )}
        </ul>
      </section>

      {/* ------------------------------------------------------------ how it works */}
      <section aria-labelledby="how-title" className={sectionClass}>
        <SectionTitle id="how-title">איך זה עובד?</SectionTitle>
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            ["בוחרים עיצוב", "בחרו את דגם המזוזה שאתם הכי אוהבים."],
            ["מעצבים", "בחרו צבע, מילוי וכיתוב אישי."],
            [
              "מוסיפים לסל",
              hasParchment
                ? "אפשר להוסיף גם קלף, להמשיך למזוזות נוספות ולשלוח הזמנה אחת מסודרת."
                : "אפשר להמשיך למזוזות נוספות ולשלוח הזמנה אחת מסודרת.",
            ],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-4 rounded-3xl border border-line bg-white p-5 shadow-sm md:block md:text-center">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-lg font-bold text-white md:mx-auto md:mb-3"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-bold">
                  <span className="sr-only">{i + 1}. </span>
                  {title}
                </h3>
                <p className="mt-1 leading-7 text-brown-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ parchment */}
      {hasParchment && (
        <section aria-labelledby="parchment-title" className={sectionClass}>
          <div className="rounded-3xl border border-gold-soft bg-[#fbf6ed] p-6 text-center md:p-10">
            <h2 id="parchment-title" className="text-2xl font-bold md:text-3xl">
              רוצים להוסיף גם קלף?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl leading-7 text-brown-soft">
              במהלך עיצוב המזוזה תוכלו לבחור אם להזמין אותה עם או בלי קלף.
            </p>
            <p className="mx-auto mt-2 max-w-2xl leading-7 text-brown-soft">
              אם בחרתם קלף, המחיר יוצג בנפרד ובצורה ברורה לפני ההוספה לסל.
            </p>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ gift */}
      <section aria-labelledby="gift-title" className={sectionClass}>
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="gift-title" className="text-2xl font-bold md:text-3xl">
            מזוזה אישית היא גם מתנה מיוחדת
          </h2>
          <p className="mt-3 leading-7 text-brown-soft">
            מתנה לבית חדש, למשפחה, לחברים או פשוט דרך להוסיף טאץ&apos; אישי לכניסה לבית ולחדרים.
          </p>
          <p className="mt-2 leading-7 text-brown-soft">עם שם, מילה קצרה או עיצוב שמתאים לסגנון שלכם.</p>
        </div>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section aria-labelledby="faq-title" className="mx-auto max-w-3xl px-4 py-10 md:py-12">
        <SectionTitle id="faq-title">שאלות נפוצות</SectionTitle>
        <div className="space-y-3">
          <Faq question="אפשר להוסיף כיתוב אישי?">כן. ניתן להוסיף כיתוב אישי בהתאם למגבלת התווים שמופיעה באתר.</Faq>
          <Faq question="אפשר להזמין כמה מזוזות שונות?">כן. אפשר לעצב כל מזוזה בנפרד ולהוסיף את כולן לאותו סל.</Faq>
          {hasParchment && (
            <Faq question="אפשר להזמין קלף יחד עם המזוזה?">
              כן. במידה שיש קלף זמין, תופיע אפשרות להוסיף אותו במהלך עיצוב המזוזה.
            </Faq>
          )}
          <Faq question="אפשר לבחור צבע שונה לכל מזוזה?">
            כן. כל מזוזה נשמרת בסל עם הדגם, הצבע, המילוי והכיתוב שבחרתם עבורה.
          </Faq>
          {hasParchment && (
            <Faq question="האם המזוזה מגיעה עם קלף?">
              לא כברירת מחדל. אם תרצו קלף, תוכלו לבחור אותו כתוספת במהלך ההזמנה.
            </Faq>
          )}
        </div>
      </section>
    </div>
  );
}
