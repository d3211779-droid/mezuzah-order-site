import { masked } from "@/lib/catalog/mask";

type Props = {
  src: string;
  alt: string;
  /** Outline mask: only what is inside it is shown, on white. Null = the photo as it is. */
  mask: string | null;
  /** Tailwind classes for the white box (size, border, corners). */
  className: string;
};

/** A model photo on a clean white box in the admin screens. */
export default function ModelPhoto({ src, alt, mask, className }: Props) {
  return (
    <span className={`block overflow-hidden border border-line bg-white ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-contain" style={mask ? masked(mask) : undefined} />
    </span>
  );
}
