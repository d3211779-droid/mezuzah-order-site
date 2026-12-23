import { useEffect, useRef } from "react";
import { useCatalog } from "@/lib/catalog/context";
import type { Model } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/money";
import ModelImage from "./ModelImage";
import ZoomableModelImage from "./ZoomableModelImage";

/** Only for comparing sizes: the design is painted dark so its outline is easy to see. */
const SIZE_TINT = { bodyHex: null, fillHex: "#5a4632" };

type Props = {
  value: string | null;
  onChange: (id: string) => void;
};

/** In display order: the first size of a design is the one picked when the design is chosen. */
const SIZES = ["גדול", "קטן", "הכי קטן"];

type Design = { key: string; name: string; options: { model: Model; size: string }[] };

/**
 * Models named "<design> <size>" (e.g. "אש גדול", "אש קטן") share one card.
 * Any other name, or a second model with the same design and size, gets a card of its own.
 */
function groupByDesign(models: Model[]): Design[] {
  const designs = new Map<string, Design>();
  for (const model of models) {
    const name = model.name.trim();
    // the longest first, so "הכי קטן" is not read as "קטן"
    const size = ["הכי קטן", "גדול", "קטן"].find((s) => name.endsWith(` ${s}`)) ?? "";
    const base = size ? name.slice(0, -size.length).trim() : name;
    let key = size ? `design:${base}` : `model:${model.id}`;
    if (designs.get(key)?.options.some((o) => o.size === size)) key = `model:${model.id}`;
    const design = designs.get(key) ?? { key, name: base, options: [] };
    design.options.push({ model, size });
    designs.set(key, design);
  }
  return [...designs.values()].map((d) => ({
    ...d,
    options: d.options.sort((a, b) => SIZES.indexOf(a.size) - SIZES.indexOf(b.size)),
  }));
}

/**
 * One card per design: two per row on phones and tablets, four on wide desktops. The size of the
 * chosen design is picked below the cards.
 * The photo opens a larger view; the name row below it selects the design.
 * A design without any price is shown (you can still zoom its photo) but cannot be selected.
 */
export default function ModelPicker({ value, onChange }: Props) {
  const { models } = useCatalog();
  const nothingOrderable = models.every((m) => m.priceAgorot === null);
  const designs = groupByDesign(models);
  const current = designs.find((d) => d.options.some((o) => o.model.id === value));

  // After a design is tapped, bring its sizes into view: on a phone they can be below the screen.
  const sizesRef = useRef<HTMLDivElement>(null);
  const showSizes = useRef(false);
  useEffect(() => {
    if (!showSizes.current) return;
    showSizes.current = false;
    sizesRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <>
      {nothingOrderable && (
        <p role="status" className="mb-4 rounded-xl bg-[#fbf6ed] px-4 py-3 text-sm text-gold-deep">
          כרגע לא ניתן להזמין – המחירים יעודכנו בקרוב.
        </p>
      )}
      <div role="radiogroup" aria-label="דגם" className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {designs.map((design, index) => {
          const chosen = design.options.find((o) => o.model.id === value)?.model;
          const model =
            chosen ?? (design.options.find((o) => o.model.priceAgorot !== null) ?? design.options[0]).model;
          const prices = design.options.flatMap((o) => (o.model.priceAgorot === null ? [] : [o.model.priceAgorot]));
          // before a choice, a design whose sizes cost differently says where its prices start
          const from = !chosen && new Set(prices).size > 1;
          const price = from ? Math.min(...prices) : model.priceAgorot;
          const orderable = price !== null;
          const selected = orderable && chosen !== undefined;
          const inputId = `design-${design.options[0].model.id}`;
          return (
            <div
              key={design.key}
              data-model-card
              data-orderable={orderable}
              className={`rounded-2xl border-2 border-line p-2 transition has-[:checked]:border-gold has-[:checked]:bg-[#fbf6ed] has-[:checked]:shadow-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold sm:p-3 ${
                orderable ? "bg-paper" : "bg-[#f6f2ea]"
              }`}
            >
              <input
                id={inputId}
                type="radio"
                name="model"
                value={model.id}
                checked={selected}
                disabled={!orderable}
                onChange={() => {
                  showSizes.current = true;
                  onChange(model.id);
                }}
                className="sr-only"
              />
              <div className={orderable ? "" : "opacity-70"}>
                <ZoomableModelImage
                  model={model}
                  sizes="(min-width: 1280px) 180px, (min-width: 640px) 45vw, 46vw"
                  preload={index < 2}
                />
              </div>
              <label
                htmlFor={inputId}
                className={`-mx-2 -mb-2 mt-1 flex min-h-12 items-center justify-between gap-2 px-3 py-2 sm:-mx-3 sm:-mb-3 ${
                  orderable ? "cursor-pointer" : "cursor-not-allowed"
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight sm:text-base">
                    {design.options.length > 1 ? design.name : model.name}
                  </span>
                  {design.options.length > 1 && (
                    <span className="block text-xs text-brown-soft">{design.options.length} גדלים לבחירה</span>
                  )}
                  {orderable ? (
                    <span data-price className="block text-sm font-bold text-gold-deep">
                      {from && "החל מ־"}
                      {formatPrice(price)}
                    </span>
                  ) : (
                    <span data-no-price className="block text-xs text-brown-soft sm:text-sm">
                      המחיר יעודכן בקרוב
                    </span>
                  )}
                </span>
                {!orderable ? null : selected ? (
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-sm text-white"
                  >
                    ✓
                  </span>
                ) : (
                  <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full border-2 border-line" />
                )}
              </label>
            </div>
          );
        })}
      </div>

      {current && current.options.length > 1 && (
        // the bottom scroll margin keeps the box above the phone "add to cart" bar
        <div ref={sizesRef} data-model-sizes className="mt-4 scroll-mb-28 rounded-2xl border-2 border-gold bg-[#fbf6ed] p-3 sm:p-4">
          <fieldset>
            <legend className="float-start w-full text-lg font-bold">בחרו גודל עיטור – {current.name}</legend>
            <p className="clear-both mb-3 text-sm leading-6 text-brown-soft">
              המזוזה נשארת באותו גודל, רק העיטור משתנה. בתמונות הוא צבוע כהה כדי שיהיה קל להשוות.
            </p>
            <div className="flex justify-center gap-2 sm:gap-3">
              {current.options.map(({ model, size }) => (
                <label
                  key={model.id}
                  className="flex max-w-36 flex-1 cursor-pointer flex-col items-center overflow-hidden rounded-xl border-2 border-line bg-white transition has-[:checked]:border-gold has-[:checked]:shadow-md has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold"
                >
                  <input
                    type="radio"
                    name="model-size"
                    value={model.id}
                    checked={value === model.id}
                    disabled={model.priceAgorot === null}
                    onChange={() => onChange(model.id)}
                    className="peer sr-only"
                  />
                  {/* a square photo cut at the sides, so the narrow box still shows a tall mezuzah */}
                  <span className="relative block h-48 w-full overflow-hidden">
                    <ModelImage
                      model={model}
                      tint={SIZE_TINT}
                      className="!absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2"
                      sizes="192px"
                    />
                  </span>
                  <span className="flex min-h-11 w-full flex-col items-center justify-center border-t border-line px-1 py-1 text-base font-bold peer-checked:bg-gold peer-checked:text-white">
                    {size}
                    {model.priceAgorot !== null && model.priceAgorot !== current.options[0].model.priceAgorot && (
                      <span className="text-sm">{formatPrice(model.priceAgorot)}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </>
  );
}
