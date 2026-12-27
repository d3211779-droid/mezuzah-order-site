import { useCatalog } from "@/lib/catalog/context";
import type { ItemValues } from "@/lib/validation";
import type { Tint } from "./ModelImage";
import ZoomableModelImage from "./ZoomableModelImage";

/** The customer's body / fill colours as the preview needs them (hex values come from the catalog). */
export function usePreviewTint(values: ItemValues): Tint {
  const { getColor } = useCatalog();
  return {
    bodyHex: getColor(values.colorId)?.hex ?? null,
    fillHex: values.fillId === "single" ? (getColor(values.fillColorId)?.hex ?? null) : null,
  };
}

/**
 * Large live preview of the chosen model, which opens a full-screen view. It is the same photo as in
 * the gallery, recoloured from the customer's choices.
 */
export default function SelectedModelPreview({ values }: { values: ItemValues }) {
  const model = useCatalog().getModel(values.modelId);
  const tint = usePreviewTint(values);

  if (!model) {
    return (
      <div className="flex h-56 w-full items-center justify-center px-6 text-center text-brown-soft lg:h-[min(20rem,28dvh)]">
        בחרו דגם כדי לראות אותו כאן
      </div>
    );
  }
  return (
    <>
      <ZoomableModelImage
        model={model}
        tint={tint}
        className="h-80 w-full lg:h-[min(20rem,28dvh)]"
        sizes="(min-width: 1024px) 352px, 92vw"
        preload
      />
      <p className="mt-2 text-center text-xs text-brown-soft">ההדמיה להמחשה בלבד</p>
    </>
  );
}
