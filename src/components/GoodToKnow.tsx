import { useCatalog } from "@/lib/catalog/context";

export default function GoodToKnow() {
  const { usageNote } = useCatalog().settings;
  // Empty text in the admin settings hides the whole note.
  if (!usageNote) return null;

  return (
    <div role="note" className="p-4 sm:p-6">
      <h2 className="font-bold">כדאי לדעת</h2>
      <p className="mt-1 max-w-prose whitespace-pre-line text-sm leading-6 text-brown-soft">{usageNote}</p>
    </div>
  );
}
