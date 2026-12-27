import Image from "next/image";
import { useCatalog } from "@/lib/catalog/context";
import { FILL_DEPTHS } from "@/lib/catalog/fill-depth";
import type { FillId } from "@/lib/catalog/types";
import type { ItemValues } from "@/lib/validation";
import ColorPicker from "./ColorPicker";
import { OptionCheck, optionTile } from "./option";

/** Close-ups from the shop's own photos, to show what a fill changes. */
const CLOSE_UPS: Record<FillId, { src: string; alt: string }> = {
  none: { src: "/images/fill/fill-none.jpg", alt: "תקריב של עיטור חרוט בלי מילוי" },
  single: { src: "/images/fill/fill-single.jpg", alt: "תקריב של עיטור עם מילוי בצבע זהב" },
};

type FillValues = Pick<ItemValues, "fillId" | "fillColorId" | "fillDepth">;

type Props = {
  values: FillValues;
  onChange: (patch: Partial<FillValues>) => void;
  /** Shown next to the fill colours, which is the choice that can be missing. */
  colorError?: string;
};

export default function FillPicker({ values, onChange, colorError }: Props) {
  const { fills, fillOptionsEnabled } = useCatalog();
  return (
    <div>
      <div role="radiogroup" aria-label="סוג מילוי" className="grid max-w-md grid-cols-2 gap-3">
        {fills.map((fill) => (
          <label key={fill.id} className="relative block cursor-pointer">
            <input
              type="radio"
              name="fill"
              value={fill.id}
              checked={values.fillId === fill.id}
              onChange={() => onChange({ fillId: fill.id })}
              className="peer sr-only"
            />
            <span className={`flex h-full flex-col overflow-hidden ${optionTile}`}>
              <span className="relative block aspect-square w-full">
                <Image
                  src={CLOSE_UPS[fill.id].src}
                  alt={CLOSE_UPS[fill.id].alt}
                  fill
                  sizes="(min-width: 640px) 224px, 45vw"
                  className="object-cover"
                />
              </span>
              <span className="px-3 py-2.5 font-semibold">{fill.name}</span>
            </span>
            <OptionCheck />
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-brown-soft">הצבעים בצילומים הם דוגמה.</p>

      {values.fillId === "single" && (
        <>
          <div
            id="fill-color"
            role="group"
            tabIndex={-1}
            aria-labelledby="fill-color-title"
            aria-describedby={colorError ? "fill-color-error" : undefined}
            className="mt-6 scroll-mt-20 outline-none"
          >
            <h3 id="fill-color-title" className="mb-3 font-semibold">
              צבע המילוי
            </h3>
            {colorError && (
              <p id="fill-color-error" role="alert" className="mb-3 text-sm font-medium text-error">
                {colorError}
              </p>
            )}
            <ColorPicker
              name="fillColor"
              label="צבע המילוי"
              value={values.fillColorId}
              onChange={(id) => onChange({ fillColorId: id })}
            />
          </div>

          {fillOptionsEnabled && (
            <div data-fill-depth className="mt-6">
              <h3 className="mb-3 font-semibold">
                גובה המילוי <span className="text-sm font-normal text-brown-soft">(ללא הבדל במחיר)</span>
              </h3>
              <div role="radiogroup" aria-label="גובה המילוי" className="grid gap-2 sm:grid-cols-3 sm:gap-3">
                {FILL_DEPTHS.map((depth) => (
                  <label key={depth.id} className="relative block cursor-pointer">
                    <input
                      type="radio"
                      name="fillDepth"
                      value={depth.id}
                      checked={values.fillDepth === depth.id}
                      onChange={() => onChange({ fillDepth: depth.id })}
                      className="peer sr-only"
                    />
                    <span className={`flex h-full min-h-14 flex-col justify-center px-3 py-2 ${optionTile}`}>
                      <span className="font-semibold">{depth.label}</span>
                      <span className="text-xs text-brown-soft">{depth.description}</span>
                    </span>
                    <OptionCheck />
                  </label>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
