import { useEffect, useState, type RefObject } from "react";
import { useCatalog } from "@/lib/catalog/context";
import { formatPrice } from "@/lib/money";
import type { ItemValues } from "@/lib/validation";
import ModelImage from "./ModelImage";

/** Height of the sticky top bar: whatever is behind it does not count as on screen. */
const TOP_BAR_PX = 64;

type Props = {
  values: ItemValues;
  /** The regular "add to cart" button: while it is on screen this bar stays away. */
  anchorRef: RefObject<HTMLButtonElement | null>;
};

/**
 * Phones only: thumbnail, price and "add to cart" pinned to the bottom once a model is chosen.
 * It is a submit button of the order form, so a missing choice is handled exactly like the
 * regular button (the form scrolls to it).
 */
export default function MobileAddBar({ values, anchorRef }: Props) {
  const { getModel, getColor, getParchment } = useCatalog();
  // Assume visible until the observer says otherwise, so the bar never flashes on load.
  const [anchorVisible, setAnchorVisible] = useState(true);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const observer = new IntersectionObserver(
      (entries) => setAnchorVisible(entries[entries.length - 1].intersectionRatio >= 0.6),
      { rootMargin: `-${TOP_BAR_PX}px 0px 0px 0px`, threshold: [0, 0.6] },
    );
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [anchorRef]);

  const model = getModel(values.modelId);
  if (!model || model.priceAgorot === null || anchorVisible) return null;

  const total = model.priceAgorot + (getParchment(values.parchmentId)?.priceAgorot ?? 0);
  const tint = {
    bodyHex: getColor(values.colorId)?.hex ?? null,
    fillHex: values.fillId === "single" ? (getColor(values.fillColorId)?.hex ?? null) : null,
  };

  return (
    <div
      data-mobile-add-bar
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white p-3 shadow-[0_-4px_16px_rgba(60,48,40,0.08)] lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <ModelImage key={model.id} model={model} tint={tint} className="h-16 w-14 shrink-0 border border-line" sizes="56px" />
        <p className="min-w-0 flex-1">
          <strong data-bar-price className="block text-xl font-bold">
            {formatPrice(total)}
          </strong>
          <span className="block text-xs text-brown-soft">כולל מע״מ</span>
        </p>
        <button
          type="submit"
          className="min-h-14 shrink-0 whitespace-nowrap rounded-lg bg-gold-deep px-6 text-lg font-bold text-white transition hover:bg-gold-darker active:scale-[0.99]"
        >
          הוסף לסל
        </button>
      </div>
    </div>
  );
}
