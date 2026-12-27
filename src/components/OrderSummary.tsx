import type { ReactNode } from "react";
import { useCatalog } from "@/lib/catalog/context";
import { fillDepthLabel } from "@/lib/catalog/fill-depth";
import { formatPrice } from "@/lib/money";
import type { ItemValues } from "@/lib/validation";
import Swatch from "./Swatch";

const EMPTY = "—";

function ColorValue({ id }: { id: string | null }) {
  const { getColor } = useCatalog();
  const color = getColor(id);
  if (!color) return <>{EMPTY}</>;
  return (
    <span className="inline-flex items-center gap-2">
      <Swatch hex={color.hex} name={color.name} className="h-4 w-4 border-white/60" />
      {color.name}
    </span>
  );
}

/** What was chosen so far (the contact details are entered later, at checkout). */
export default function OrderSummary({ values }: { values: ItemValues }) {
  const { getModel, getFill, getParchment, fillOptionsEnabled, settings } = useCatalog();
  const personalText = values.personalText.trim();

  const model = getModel(values.modelId);
  const fill = getFill(values.fillId);
  const parchment = getParchment(values.parchmentId);
  const price = model?.priceAgorot ?? null;

  const rows: [string, ReactNode][] = [
    ["דגם", model?.name ?? EMPTY],
    ["צבע המזוזה", <ColorValue key="body" id={values.colorId} />],
    [
      "מילוי",
      fill?.id === "single" ? (
        <span key="fill" className="inline-flex flex-wrap items-center gap-x-2">
          <ColorValue id={values.fillColorId} />
          {fillOptionsEnabled && <span data-summary-fill-depth>({fillDepthLabel(values.fillDepth) ?? EMPTY})</span>}
        </span>
      ) : (
        (fill?.name ?? EMPTY)
      ),
    ],
    ...(personalText ? ([["כיתוב אישי", personalText]] as [string, ReactNode][]) : []),
    ...(parchment && price !== null
      ? ([
          ["מחיר המזוזה", formatPrice(price)],
          [
            parchment.name,
            <span key="parchment" data-summary-parchment-price>
              +{formatPrice(parchment.priceAgorot)}
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
  ];

  return (
    <>
      <dl className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-[#d9c39a]">{label}</dt>
            <dd className="break-words text-left font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {settings.closedBackTitle && (
        <p className="mt-3 text-xs leading-5 text-[#d9c39a]">
          {settings.closedBackTitle}
          {settings.closedBackText && `, ${settings.closedBackText}`}
        </p>
      )}
    </>
  );
}

/** The live price of the mezuzah being designed. Read out when it changes. */
export function OrderTotal({ values }: { values: ItemValues }) {
  const { getModel, getParchment } = useCatalog();
  const price = getModel(values.modelId)?.priceAgorot ?? null;
  const total = price === null ? null : price + (getParchment(values.parchmentId)?.priceAgorot ?? 0);

  return (
    <p role="status" className="flex items-baseline justify-between gap-4">
      {total !== null && (
        <>
          <span className="font-bold">מחיר</span>
          <span>
            <strong data-summary-price className="text-2xl">
              {formatPrice(total)}
            </strong>{" "}
            <span className="text-xs text-[#d9c39a]">כולל מע״מ</span>
          </span>
        </>
      )}
    </p>
  );
}
