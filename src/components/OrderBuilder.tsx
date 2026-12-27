"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/lib/cart/context";
import { MAX_LINES, MAX_QUANTITY } from "@/lib/cart/store";
import { useCatalog } from "@/lib/catalog/context";
import { DEFAULT_FILL_DEPTH } from "@/lib/catalog/fill-depth";
import { ITEM_FIELD_ORDER, validateItem, type ItemFieldKey, type ItemValues } from "@/lib/validation";
import ColorPicker from "./ColorPicker";
import CustomDesignCard from "./CustomDesignCard";
import FillPicker from "./FillPicker";
import GoodToKnow from "./GoodToKnow";
import MobileAddBar from "./MobileAddBar";
import { TallModelImage } from "./ModelImage";
import ModelPicker from "./ModelPicker";
import OrderSummary, { OrderTotal } from "./OrderSummary";
import ParchmentPicker from "./ParchmentPicker";
import SectionCard from "./SectionCard";
import SelectedModelPreview, { usePreviewTint } from "./SelectedModelPreview";

const initialValues = (defaultFillId: string, defaultColorId: string | null): ItemValues => ({
  modelId: null,
  colorId: defaultColorId,
  fillId: defaultFillId,
  fillColorId: null,
  fillDepth: DEFAULT_FILL_DEPTH,
  personalText: "",
  parchmentId: null,
});

const FIELD_DOM_ID: Record<ItemFieldKey, string> = {
  model: "section-model",
  color: "section-color",
  fill: "section-fill",
  personalText: "personalText",
  parchment: "section-parchment",
};

const inputClass = (invalid: boolean) =>
  `w-full min-h-12 rounded-xl border bg-paper px-4 py-3 text-base outline-none transition focus:border-gold-deep focus:ring-2 focus:ring-gold-soft ${
    invalid ? "border-error" : "border-field"
  }`;

/** Confirmation after "add to cart": stays on screen for a while, with a way to the cart. */
function AddedToast({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 10000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      data-added-toast
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:inset-x-auto sm:bottom-4 sm:start-4 sm:w-96 sm:px-0 sm:pb-0"
    >
      <div className="flex items-center gap-3 rounded-xl bg-brown px-4 py-3 text-white shadow-lg">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-deep text-white"
        >
          ✓
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">המזוזה נוספה לסל</p>
          <Link href="/cart" className="text-sm font-semibold text-[#e7d6b6] underline underline-offset-4">
            לסל הקניות
          </Link>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירת ההודעה"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-white/80 hover:bg-white/10"
        >
          ×
        </button>
      </div>
    </div>
  );
}

export default function OrderBuilder({ initialModelId = null }: { initialModelId?: string | null }) {
  const catalog = useCatalog();
  const cart = useCart();
  const { personalTextMax, personalTextSizeNote } = catalog.settings;
  // "No fill" is the default; if it is switched off in the admin panel, the first available fill is used.
  const defaultFillId = (catalog.fills.find((f) => f.id === "none") ?? catalog.fills[0]).id;
  // White starts selected. If it is renamed or unavailable, the customer picks a colour as before.
  const defaultColorId = catalog.colors.find((c) => c.name.trim() === "לבן")?.id ?? null;
  // A model chosen on the home page starts selected - but only if it exists and has a price.
  const preselected = catalog.models.find((m) => m.id === initialModelId && m.priceAgorot !== null)?.id ?? null;
  const [values, setValues] = useState<ItemValues>(() => ({
    ...initialValues(defaultFillId, defaultColorId),
    modelId: preselected,
  }));
  const [touched, setTouched] = useState<Partial<Record<ItemFieldKey, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [addedToast, setAddedToast] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const holdRef = useRef<{ el: Element; top: number } | null>(null);

  // Coming from "לבחירת הדגם": the model is done, so take the customer straight to the colour step.
  useEffect(() => {
    if (preselected) document.getElementById("section-color")?.scrollIntoView({ block: "start" });
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A model that does not allow a fill has no fill step at all: it is always ordered without one.
  const selectedModel = catalog.getModel(values.modelId);
  const showFill = selectedModel?.allowsFill !== false;
  const fillStepCount = showFill ? 1 : 0;

  const errors = validateItem(values, catalog);
  const shown = (key: ItemFieldKey) =>
    attempted || touched[key] || (key === "personalText" && values.personalText !== "") ? errors[key] : undefined;

  const update = <K extends keyof ItemValues>(key: K, value: ItemValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const blur = (key: ItemFieldKey) => setTouched((t) => ({ ...t, [key]: true }));

  function handleAddToCart(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    setAddError(null);

    const firstInvalid = ITEM_FIELD_ORDER.find((key) => errors[key]);
    if (firstInvalid) {
      // a missing fill colour is the one gap inside a long step, so go to the colours themselves
      const missing = firstInvalid === "fill" ? document.getElementById("fill-color") : null;
      const el = missing ?? document.getElementById(FIELD_DOM_ID[firstInvalid]);
      el?.scrollIntoView({ block: firstInvalid === "personalText" ? "center" : "start", behavior: "smooth" });
      el?.focus({ preventScroll: true });
      return;
    }

    const model = catalog.getModel(values.modelId);
    if (!model || !values.colorId) return;
    const result = cart.add({
      modelId: model.id,
      modelName: model.name,
      bodyColorId: values.colorId,
      fillType: values.fillId === "single" ? "single" : "none",
      fillColorId: values.fillId === "single" ? values.fillColorId : null,
      // the depth only exists together with a fill (and once the database can store it)
      fillDepth: values.fillId === "single" && catalog.fillOptionsEnabled ? values.fillDepth : null,
      personalText: values.personalText,
      parchmentId: values.parchmentId,
    });
    if (!result.ok) {
      setAddError(
        result.reason === "max-lines"
          ? `בסל כבר יש ${MAX_LINES} מוצרים שונים. אפשר להסיר פריט, או להמשיך להזמנה.`
          : `אי אפשר להוסיף יותר מ-${MAX_QUANTITY} יחידות מאותה מזוזה.`,
      );
      return;
    }

    // Ready for the next mezuzah: clear the selection and say so, without moving the customer.
    const inView = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)?.closest("section");
    holdRef.current = inView ? { el: inView, top: inView.getBoundingClientRect().top } : null;
    setValues(initialValues(defaultFillId, defaultColorId));
    setTouched({});
    setAttempted(false);
    setAddedToast(true);
    // the phone bar is about to go away together with the selection: keep keyboard focus in the form
    if (document.activeElement?.closest("[data-mobile-add-bar]")) formRef.current?.focus({ preventScroll: true });
  }

  // Clearing the selection removes the size box higher up. Keep what was on screen where it was
  // (Safari does not do this by itself).
  useLayoutEffect(() => {
    const hold = holdRef.current;
    holdRef.current = null;
    if (hold?.el.isConnected) {
      window.scrollBy({ top: hold.el.getBoundingClientRect().top - hold.top, behavior: "instant" });
    }
  }, [values]);

  const tint = usePreviewTint(values);
  const textError = shown("personalText");
  const textLength = values.personalText.length;

  return (
    <form ref={formRef} tabIndex={-1} noValidate onSubmit={handleAddToCart} className="px-4 pb-12 outline-none">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="-mx-4 divide-y divide-line border-y border-line bg-white sm:mx-0 sm:rounded-xl sm:border-x">
          <SectionCard
            id="section-model"
            step={1}
            title="דגם"
            hint="העיטור מוכהה בתמונות כדי שיהיה קל להשוות."
            error={shown("model")}
          >
            <ModelPicker
              value={values.modelId}
              onChange={(id) => {
                // switching to a model without a fill drops any fill chosen so far
                const allows = catalog.getModel(id)?.allowsFill !== false;
                setValues((v) => ({
                  ...v,
                  modelId: id,
                  ...(allows ? {} : { fillId: defaultFillId, fillColorId: null, fillDepth: DEFAULT_FILL_DEPTH }),
                }));
                blur("model");
                // the confirmation would cover the bottom bar of the next mezuzah
                setAddedToast(false);
              }}
            />
            <CustomDesignCard />
          </SectionCard>

          {/* On phones the mezuzah stays next to the colour choices; on desktops it is in the side column. */}
          <div className="flex lg:block">
            <div className="min-w-0 flex-1 divide-y divide-line">
              <SectionCard id="section-color" step={2} title="צבע המזוזה" error={shown("color")}>
                <ColorPicker
                  name="color"
                  label="צבע המזוזה"
                  value={values.colorId}
                  onChange={(id) => {
                    update("colorId", id);
                    blur("color");
                  }}
                />
              </SectionCard>

              {showFill && (
                <SectionCard
                  id="section-fill"
                  step={3}
                  title="מילוי"
                  error={values.fillId === "single" ? undefined : shown("fill")}
                >
                  <FillPicker
                    values={values}
                    colorError={shown("fill")}
                    onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
                  />
                </SectionCard>
              )}
            </div>
            {selectedModel && (
              <div data-step-preview className="w-28 shrink-0 border-s border-line sm:w-44 lg:hidden">
                <div className="sticky top-16 py-4">
                  <TallModelImage
                    key={selectedModel.id}
                    model={selectedModel}
                    tint={tint}
                    className="h-72 sm:h-96"
                    sizes="(min-width: 640px) 384px, 288px"
                  />
                </div>
              </div>
            )}
          </div>

          <SectionCard step={3 + fillStepCount} title="כיתוב אישי" hint="שם או מילה קצרה בעברית. לא חובה.">
            <input
              id="personalText"
              type="text"
              dir="rtl"
              autoComplete="off"
              value={values.personalText}
              onChange={(e) => update("personalText", e.target.value)}
              onBlur={() => blur("personalText")}
              placeholder="לדוגמה: כהן"
              aria-label="כיתוב אישי"
              aria-invalid={!!textError}
              aria-describedby="personalText-help"
              className={`${inputClass(!!textError)} max-w-44 text-center`}
            />
            <div id="personalText-help" className="mt-2 flex max-w-44 items-start justify-between gap-3 text-sm">
              <span role="alert" className="font-medium text-error">
                {textError}
              </span>
              <span dir="ltr" className={textLength > personalTextMax ? "font-medium text-error" : "text-brown-soft"}>
                {textLength}/{personalTextMax}
              </span>
            </div>
            <p className="mt-1 text-sm text-brown-soft">{personalTextSizeNote}</p>
          </SectionCard>

          {catalog.parchments.length > 0 && (
            <SectionCard
              id="section-parchment"
              step={4 + fillStepCount}
              title="קלף"
              hint="המזוזה מגיעה בלי קלף. אפשר להוסיף אותו להזמנה בתוספת תשלום."
              error={shown("parchment")}
            >
              <ParchmentPicker value={values.parchmentId} onChange={(id) => update("parchmentId", id)} />
            </SectionCard>
          )}

          <GoodToKnow />
        </div>

        {/* On desktops the column never gets taller than the window: the list of choices scrolls, so the price and
            the button stay in view. Only on a very short window does the whole column scroll. */}
        <aside className="space-y-4 lg:sticky lg:top-16 lg:flex lg:max-h-[calc(100dvh-5rem)] lg:flex-col lg:overflow-y-auto">
          <div
            className={`shrink-0 rounded-xl border border-line bg-white p-4 ${selectedModel ? "" : "max-lg:hidden"}`}
          >
            <SelectedModelPreview values={values} />
          </div>

          <div className={`flex flex-col rounded-xl bg-brown p-5 text-white ${selectedModel ? "lg:min-h-72" : ""}`}>
            <h2 className="mb-3 text-lg font-bold">המזוזה שלכם</h2>
            {selectedModel ? (
              <div className="mb-3 border-b border-white/15 pb-3 lg:min-h-0 lg:overflow-y-auto lg:[scrollbar-color:#8a7560_transparent] lg:[scrollbar-width:thin]">
                <OrderSummary values={values} />
              </div>
            ) : (
              <p className="text-sm text-[#d9c39a]">בחרו דגם כדי לראות כאן את הבחירות ואת המחיר.</p>
            )}
            <OrderTotal values={values} />

            {attempted && Object.keys(errors).length > 0 && (
              <p role="alert" className="mt-3 rounded-lg bg-white/10 p-3 text-sm">
                יש להשלים את השדות המסומנים לפני ההוספה לסל.
              </p>
            )}

            {addError && (
              <p role="alert" className="mt-3 rounded-lg bg-white/10 p-3 text-sm font-medium">
                {addError}
              </p>
            )}

            <button
              ref={addButtonRef}
              type="submit"
              className="mt-4 min-h-14 w-full shrink-0 rounded-lg bg-gold-soft px-6 text-lg font-bold text-brown transition hover:bg-white active:scale-[0.99]"
            >
              הוסף לסל
            </button>
          </div>
        </aside>
      </div>

      <MobileAddBar values={values} anchorRef={addButtonRef} />

      {/* the live region is always there, so the confirmation is read out when it appears */}
      <div role="status">{addedToast && <AddedToast onClose={() => setAddedToast(false)} />}</div>
    </form>
  );
}
