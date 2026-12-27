import { useCatalog } from "@/lib/catalog/context";
import { parchmentInfo } from "@/lib/catalog/parchment";
import { formatPrice } from "@/lib/money";
import { OptionCheck, optionTile } from "./option";

type Props = {
  /** null = no parchment. */
  value: string | null;
  onChange: (id: string | null) => void;
};

const tile = `flex h-full min-h-16 flex-col justify-center px-4 py-3 ${optionTile}`;

/**
 * "No parchment" plus one option per available parchment (the catalog already holds them in the
 * admin's order). Names come from the database exactly as typed - nothing is hard-coded here.
 */
export default function ParchmentPicker({ value, onChange }: Props) {
  const { parchments, getParchment } = useCatalog();
  const selected = getParchment(value);

  return (
    <div>
      <div role="radiogroup" aria-label="קלף" className="grid grid-cols-2 gap-3">
        <label className="relative block cursor-pointer">
          <input
            type="radio"
            name="parchment"
            value="none"
            checked={value === null}
            onChange={() => onChange(null)}
            className="peer sr-only"
          />
          <span className={tile}>
            <span className="font-semibold">ללא קלף</span>
          </span>
          <OptionCheck />
        </label>

        {parchments.map((p) => (
          <label key={p.id} className="relative block cursor-pointer">
            <input
              type="radio"
              name="parchment"
              value={p.id}
              checked={value === p.id}
              onChange={() => onChange(p.id)}
              className="peer sr-only"
            />
            <span data-parchment-option className={tile}>
              <span className="font-semibold">{p.name}</span>
              <span className="text-sm font-bold text-gold-deep">+{formatPrice(p.priceAgorot)}</span>
            </span>
            <OptionCheck />
          </label>
        ))}
      </div>

      {selected && (
        <div data-parchment-info className="mt-3 text-sm text-brown">
          <p>{parchmentInfo(selected)}</p>
          {selected.note && <p className="mt-1 text-brown-soft">{selected.note}</p>}
        </div>
      )}
    </div>
  );
}
