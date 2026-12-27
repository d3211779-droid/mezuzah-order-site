import { useEffect, useRef } from "react";
import { useCatalog } from "@/lib/catalog/context";
import type { Model } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/money";
import { TallModelImage } from "./ModelImage";
import { OptionCheck, optionTile } from "./option";

/** Only for comparing: the engraving is darkened, because white on white is hard to tell apart. */
const COMPARE_TINT = { bodyHex: null, fillHex: "#8a7560" };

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
 * One card per design: two per row on phones and tablets, four on wide desktops. The whole card
 * selects the design; its size is picked below the cards.
 * A design without any price is shown but cannot be selected.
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
        <p role="status" className="mb-4 rounded-lg bg-tint px-4 py-3 text-sm text-gold-deep">
          כרגע לא ניתן להזמין – המחירים יעודכנו בקרוב.
        </p>
      )}
      <div role="radiogroup" aria-label="דגם" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {designs.map((design, index) => {
          const chosen = design.options.find((o) => o.model.id === value)?.model;
          const model =
            chosen ?? (design.options.find((o) => o.model.priceAgorot !== null) ?? design.options[0]).model;
          const prices = design.options.flatMap((o) => (o.model.priceAgorot === null ? [] : [o.model.priceAgorot]));
          // before a choice, a design whose sizes cost differently says where its prices start
          const from = !chosen && new Set(prices).size > 1;
          const price = from ? Math.min(...prices) : model.priceAgorot;
          const orderable = price !== null;
          return (
            <label
              key={design.key}
              data-model-card
              data-orderable={orderable}
              className={`relative block ${orderable ? "cursor-pointer" : "cursor-not-allowed"}`}
            >
              <input
                type="radio"
                name="model"
                value={model.id}
                checked={orderable && chosen !== undefined}
                disabled={!orderable}
                onChange={() => {
                  showSizes.current = true;
                  onChange(model.id);
                }}
                className="peer sr-only"
              />
              <span className={`flex h-full flex-col overflow-hidden ${optionTile}`}>
                <TallModelImage
                  model={model}
                  tint={COMPARE_TINT}
                  className={`aspect-[4/5] ${orderable ? "" : "opacity-60"}`}
                  sizes="(min-width: 1280px) 220px, (min-width: 640px) 440px, 58vw"
                  preload={index < 2}
                />
                <span className="flex flex-col px-3 py-2.5">
                  <span className="font-semibold leading-tight">
                    {design.options.length > 1 ? design.name : model.name}
                  </span>
                  {design.options.length > 1 && (
                    <span className="mt-0.5 text-xs text-brown-soft">{design.options.length} גדלים לבחירה</span>
                  )}
                  {orderable ? (
                    <span data-price className="mt-0.5 text-sm font-bold text-gold-deep">
                      {from && "החל מ־"}
                      {formatPrice(price)}
                    </span>
                  ) : (
                    <span data-no-price className="mt-0.5 text-xs text-brown-soft sm:text-sm">
                      המחיר יעודכן בקרוב
                    </span>
                  )}
                </span>
              </span>
              <OptionCheck />
            </label>
          );
        })}
      </div>

      {current && current.options.length > 1 && (
        // the bottom scroll margin keeps the sizes above the phone "add to cart" bar
        <div ref={sizesRef} data-model-sizes className="mt-4 scroll-mb-28 rounded-lg bg-tint p-3 sm:p-4">
          <fieldset>
            <legend className="float-start w-full text-lg font-bold">בחרו גודל עיטור – {current.name}</legend>
            <p className="clear-both mb-3 text-sm text-brown-soft">הגודל הוא של העיטור, לא של המזוזה.</p>
            <div className="flex justify-center gap-2 sm:gap-3">
              {current.options.map(({ model, size }) => (
                <label
                  key={model.id}
                  className="relative block max-w-36 flex-1 cursor-pointer has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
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
                  <span className={`flex flex-col overflow-hidden ${optionTile} peer-checked:[&_[data-size-name]]:bg-gold-deep peer-checked:[&_[data-size-name]]:text-white`}>
                    <TallModelImage model={model} tint={COMPARE_TINT} className="h-48" sizes="192px" />
                    <span
                      data-size-name
                      className="flex min-h-11 w-full flex-col items-center justify-center px-1 py-1 text-base font-bold"
                    >
                      {size}
                      {model.priceAgorot !== null && model.priceAgorot !== current.options[0].model.priceAgorot && (
                        <span className="text-sm">{formatPrice(model.priceAgorot)}</span>
                      )}
                    </span>
                  </span>
                  <OptionCheck />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </>
  );
}
