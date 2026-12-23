import Image from "next/image";

/**
 * The shop's own photos of finished mezuzahs (the model images below are used for the colour
 * preview). All are 1:2 with the mezuzah centred. They are small files, so keep them small here.
 */
const PHOTOS = [
  { src: "/images/hero/hero-black-gold.jpg", alt: "מזוזה שחורה עם עיטור ש בזהב" },
  { src: "/images/hero/hero-stone-door.jpg", alt: "מזוזה עם עיטור אש מותקנת על משקוף" },
  { src: "/images/hero/hero-white-gold.jpg", alt: "מזוזה לבנה עם עיטור ש בזהב" },
  { src: "/images/hero/hero-yellow-studio.jpg", alt: "מזוזה צהובה עם עיטור אש" },
];

export default function PhotoStrip() {
  return (
    <figure data-photo-strip className="px-4 pb-4">
      <ul className="flex justify-center gap-2 md:gap-4">
        {PHOTOS.map((p) => (
          <li key={p.src} className="relative aspect-[1/2] max-w-20 flex-1 overflow-hidden rounded-xl border border-line bg-white md:max-w-24">
            <Image
              src={p.src}
              alt={p.alt}
              fill
              sizes="(min-width: 768px) 96px, 80px"
              loading="eager"
              className="object-cover"
            />
          </li>
        ))}
      </ul>
      <figcaption className="mt-2 text-center text-xs text-brown-soft">צילומים של המזוזות שלנו</figcaption>
    </figure>
  );
}
