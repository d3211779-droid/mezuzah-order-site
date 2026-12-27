import { useCatalog } from "@/lib/catalog/context";
import Swatch from "./Swatch";

type Props = {
  name: string;
  label: string;
  value: string | null;
  onChange: (id: string) => void;
};

/** Large colour circles. The catalog only contains colours that are currently available. */
export default function ColorPicker({ name, label, value, onChange }: Props) {
  const { colors } = useCatalog();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-x-2 gap-y-4 sm:gap-x-4">
      {colors.map((color) => (
        <label key={color.id} className="block w-16 cursor-pointer sm:w-20">
          <input
            type="radio"
            name={name}
            value={color.id}
            checked={value === color.id}
            onChange={() => onChange(color.id)}
            className="peer sr-only"
          />
          {/* chosen = a ring around the circle and a bold name, so it does not depend on colour */}
          <span className="mx-auto block w-fit rounded-full border-2 border-transparent p-1 leading-none transition peer-checked:border-gold-deep peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-deep">
            <Swatch hex={color.hex} name={color.name} size="lg" className="h-12 w-12" />
          </span>
          <span className="mt-1 block text-center text-sm leading-tight peer-checked:font-bold">{color.name}</span>
        </label>
      ))}
    </div>
  );
}
