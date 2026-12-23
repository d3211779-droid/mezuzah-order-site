import { useCatalog } from "@/lib/catalog/context";
import type { Model } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/money";
import ZoomableModelImage from "./ZoomableModelImage";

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
                onChange={() => onChange(model.id)}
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
        <fieldset data-model-sizes className="mt-4">
          <legend className="mb-2 text-sm font-semibold">גודל העיטור – {current.name}</legend>
          <div className="flex flex-wrap gap-2">
            {current.options.map(({ model, size }) => (
              <label
                key={model.id}
                className="flex min-h-12 min-w-24 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-line bg-paper px-4 py-2 text-sm font-semibold transition has-[:checked]:border-gold has-[:checked]:bg-[#fbf6ed] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold"
              >
                <input
                  type="radio"
                  name="model-size"
                  value={model.id}
                  checked={value === model.id}
                  disabled={model.priceAgorot === null}
                  onChange={() => onChange(model.id)}
                  className="sr-only"
                />
                {size}
                {model.priceAgorot !== null && model.priceAgorot !== current.options[0].model.priceAgorot && (
                  <span className="font-bold text-gold-deep">{formatPrice(model.priceAgorot)}</span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
