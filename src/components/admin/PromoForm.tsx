"use client";

import { useState, useTransition } from "react";
import { savePromoSettings } from "@/app/admin/settings-actions";
import { agorotToInput, formatPrice, parseShekels } from "@/lib/money";
import { PROMO_MIN_QUANTITY_RANGE, PROMO_SUBTITLE_MAX, promoTitle, type Promo } from "@/lib/pricing";
import { Toggle, inputClass, primaryButton } from "./catalog-ui";

/**
 * The quantity promotion. The title customers see is built from the numbers (and the models'
 * regular prices), so it is shown here as a live preview and is never typed by hand.
 */
export default function PromoForm({ promo, regularPrices }: { promo: Promo; regularPrices: number[] }) {
  const [saved, setSaved] = useState(promo);
  const [enabled, setEnabled] = useState(promo.enabled);
  const [minText, setMinText] = useState(String(promo.minQuantity));
  const [priceText, setPriceText] = useState(agorotToInput(promo.unitPriceAgorot));
  const [subtitle, setSubtitle] = useState(promo.subtitle);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const minQuantity = Number(minText);
  const minOk =
    minText.trim() !== "" &&
    Number.isInteger(minQuantity) &&
    minQuantity >= PROMO_MIN_QUANTITY_RANGE.min &&
    minQuantity <= PROMO_MIN_QUANTITY_RANGE.max;
  const parsedPrice = parseShekels(priceText);
  const priceOk = parsedPrice.ok && parsedPrice.agorot !== null;
  const subtitleOk = subtitle.trim().length <= PROMO_SUBTITLE_MAX;
  const valid = minOk && priceOk && subtitleOk;

  const draft: Promo | null = valid
    ? { enabled, minQuantity, unitPriceAgorot: (parsedPrice as { agorot: number }).agorot, subtitle: subtitle.trim() }
    : null;
  const dirty =
    !draft ||
    draft.enabled !== saved.enabled ||
    draft.minQuantity !== saved.minQuantity ||
    draft.unitPriceAgorot !== saved.unitPriceAgorot ||
    draft.subtitle !== saved.subtitle;
  const title = draft ? promoTitle(draft, regularPrices) : null;
  const noSaving = !!draft && draft.enabled && regularPrices.length > 0 && !title;

  function save() {
    if (!draft) return;
    setMessage(null);
    start(async () => {
      const result = await savePromoSettings(draft);
      if (result.ok) {
        setSaved(draft);
        setMessage({ ok: true, text: "נשמר" });
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  return (
    <section data-promo-settings aria-labelledby="group-promo" className="rounded-3xl border border-line bg-white p-5 shadow-sm">
      <h2 id="group-promo" className="text-lg font-bold">
        מבצע כמות
      </h2>
      <p className="mb-4 text-sm text-brown-soft">
        מחיר מוזל לכל מזוזה כשבסל יש כמות מסוימת של מזוזות (כל הדגמים יחד). הקלף לא נספר ולא מקבל הנחה. המחיר הרגיל
        של כל מזוזה הוא המחיר של הדגם שלה (מסך ״דגמים״), והמבצע אף פעם לא מייקר דגם שזול ממנו.
      </p>

      <div className="space-y-4">
        <Toggle checked={enabled} onChange={setEnabled} disabled={pending} onLabel="המבצע פעיל" offLabel="המבצע כבוי" />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-bold">כמות שמפעילה את המבצע</span>
            <input
              type="number"
              inputMode="numeric"
              dir="ltr"
              min={PROMO_MIN_QUANTITY_RANGE.min}
              max={PROMO_MIN_QUANTITY_RANGE.max}
              value={minText}
              disabled={pending}
              aria-invalid={!minOk}
              onChange={(e) => setMinText(e.target.value)}
              className={`${inputClass} max-w-32 text-right`}
            />
            {!minOk && (
              <span role="alert" className="mt-1 block text-sm font-medium text-error">
                מספר שלם בין {PROMO_MIN_QUANTITY_RANGE.min} ל-{PROMO_MIN_QUANTITY_RANGE.max}.
              </span>
            )}
          </label>
          <label className="block">
            <span className="mb-1 block font-bold">מחיר ליחידה במבצע (₪, כולל מע״מ)</span>
            <input
              inputMode="decimal"
              dir="ltr"
              value={priceText}
              disabled={pending}
              aria-invalid={!priceOk}
              onChange={(e) => setPriceText(e.target.value)}
              className={`${inputClass} max-w-32 text-right`}
            />
            {!priceOk && (
              <span role="alert" className="mt-1 block text-sm font-medium text-error">
                {parsedPrice.ok ? "יש להזין מחיר." : parsedPrice.error}
              </span>
            )}
          </label>
        </div>

        <label className="block">
          <span className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-bold">
              שורת הסבר מתחת לכותרת <span className="text-sm font-normal text-brown-soft">(אופציונלי)</span>
            </span>
            <span dir="ltr" className={`text-sm ${subtitleOk ? "text-brown-soft" : "font-medium text-error"}`}>
              {subtitle.trim().length}/{PROMO_SUBTITLE_MAX}
            </span>
          </span>
          <input
            type="text"
            value={subtitle}
            disabled={pending}
            onChange={(e) => setSubtitle(e.target.value)}
            className={inputClass}
          />
        </label>

        <div data-promo-preview className="rounded-2xl bg-[#fbf6ed] p-4">
          <p className="mb-1 text-sm text-brown-soft">כך זה ייראה בראש מסך ההזמנה (הכותרת נבנית אוטומטית מהמחירים):</p>
          {!enabled ? (
            <p className="text-sm text-brown-soft">המבצע כבוי: הפס לא מוצג והמחירים רגילים.</p>
          ) : title ? (
            <>
              <p className="font-bold text-brown">{title}</p>
              {subtitle.trim() && <p className="text-sm text-brown-soft">{subtitle.trim()}</p>}
            </>
          ) : noSaving && draft ? (
            <p className="text-sm font-medium text-error">
              מחיר המבצע ({formatPrice(draft.unitPriceAgorot)}) לא נמוך ממחיר אף דגם, ולכן הוא לא יוצג ולא ישנה מחירים.
            </p>
          ) : (
            <p className="text-sm text-brown-soft">אין עדיין דגמים פעילים עם מחיר.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={save} disabled={!dirty || !valid || pending} className={`${primaryButton} !min-h-11 !px-5`}>
            {pending ? "שומר…" : "שמירה"}
          </button>
          {message && (
            <span role="status" className={`text-sm font-medium ${message.ok ? "text-[#2f5f27]" : "text-error"}`}>
              {message.text}
            </span>
          )}
          {!message && dirty && valid && <span className="text-sm text-brown-soft">יש שינויים שלא נשמרו</span>}
        </div>
        <p className="text-xs text-brown-soft">שינוי במבצע משפיע על הזמנות חדשות בלבד. הזמנות קיימות נשמרות במחיר שבו הוזמנו.</p>
      </div>
    </section>
  );
}
