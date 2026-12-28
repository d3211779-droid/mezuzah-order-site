"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { masked } from "@/lib/catalog/mask";
import type { Model, ModelFit } from "@/lib/catalog/types";

/** Share of the box height the mezuzah itself should fill, the same for every model. */
const TARGET_HEIGHT = 0.8;

/** CSS-only normalisation: same size, same centre, straightened if the photo leans. */
function fitStyle({ cx, cy, h, tilt = 0 }: ModelFit): CSSProperties {
  const scale = (TARGET_HEIGHT * 1024) / h;
  const x = ((512 - cx) / 1024) * scale * 100;
  const y = ((512 - cy) / 1024) * scale * 100;
  return { transform: `translate(${x}%, ${y}%) scale(${scale}) rotate(${tilt}deg)` };
}

/** Live colours for the preview. Both come from the catalog's hex values. */
export type Tint = { bodyHex: string | null; fillHex: string | null };

function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 45;
}

const photoLayer = (src: string): CSSProperties => ({
  backgroundImage: `url(${src})`,
  backgroundSize: "contain",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "center",
});

/**
 * Layered colour preview on top of the photo:
 *  1. body colour, multiplied into the mezuzah silhouette only (keeps all shading),
 *  2. for dark colours, the photo's shading is blended back so details do not vanish,
 *  3. fill colour inside the engraved design only, with the photo's shading multiplied on top.
 */
function TintLayers({ model, tint }: { model: Model; tint: Tint }) {
  const body = model.maskBodyUrl;
  const fill = model.maskFillUrl;
  return (
    <>
      {body && tint.bodyHex && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0"
            style={{ ...masked(body), backgroundColor: tint.bodyHex, mixBlendMode: "multiply" }}
          />
          {isDark(tint.bodyHex) && (
            <span
              aria-hidden="true"
              className="absolute inset-0"
              style={{ ...masked(body), ...photoLayer(model.imageUrl), mixBlendMode: "overlay", opacity: 0.75 }}
            />
          )}
        </>
      )}
      {fill && tint.fillHex && (
        <>
          <span aria-hidden="true" className="absolute inset-0" style={{ ...masked(fill), backgroundColor: tint.fillHex }} />
          <span
            aria-hidden="true"
            className="absolute inset-0"
            style={{ ...masked(fill), ...photoLayer(model.imageUrl), mixBlendMode: "multiply" }}
          />
        </>
      )}
    </>
  );
}

type Props = {
  model: Model;
  /** Tailwind classes for the box (size / aspect ratio). */
  className?: string;
  sizes: string;
  preload?: boolean;
  tint?: Tint;
  /** Serve the photo file as it is, without re-compressing it. */
  original?: boolean;
};

/**
 * The same photo in a tall, narrow box. A mezuzah is tall and thin, so the square photo loses only
 * empty white at its sides and the mezuzah itself is shown much larger. Give the box a height.
 *
 * `stage` puts the untouched photo on the warm backdrop and enlarges it until only a thin margin is
 * left around the mezuzah, by the same factor for every model, so their proportions stay comparable.
 */
export function TallModelImage({ className = "", stage = false, ...image }: Props & { stage?: boolean }) {
  // Only a photo with an outline mask can stand on the backdrop: an uploaded one brings its own.
  const staged = stage && !!image.model.maskBodyUrl;
  return (
    <span className={`relative block w-full overflow-hidden ${staged ? "bg-stage" : "bg-white"} ${className}`}>
      <ModelImage
        {...image}
        className={`!absolute left-1/2 aspect-square -translate-x-1/2 !rounded-none ${
          staged ? "top-[-8%] h-[116%] !bg-transparent" : "top-0 h-full"
        }`}
      />
    </span>
  );
}

/**
 * Model photo inside a fixed white box, with the shared size/centre/straightening so every model looks
 * alike. object-contain keeps the whole mezuzah visible (never cropped). A photo that has an outline
 * mask is cut to it, so its own background (some files have a checkerboard drawn into them) never
 * shows; a photo without one is shown as it is, with white behind any transparency.
 * If the file fails to load a neutral fallback is shown.
 */
export default function ModelImage({
  model,
  className = "aspect-square w-full",
  sizes,
  preload = false,
  tint,
  original = false,
}: Props) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <span className={`relative block overflow-hidden rounded-xl bg-white ${className}`}>
      {failed ? (
        <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm text-brown-soft">
          התמונה תתעדכן בקרוב
        </span>
      ) : (
        <>
          {!loaded && (
            // a mezuzah-shaped placeholder until the photo arrives, instead of an empty white box
            <span
              aria-hidden="true"
              className="absolute left-1/2 top-[10%] h-4/5 w-[14%] -translate-x-1/2 animate-pulse rounded-md bg-line motion-reduce:animate-none"
            />
          )}
          <span className="absolute inset-0 isolate" style={model.fit ? fitStyle(model.fit) : undefined}>
            <Image
              src={model.imageUrl}
              alt={`מזוזה בדגם ${model.name}`}
              // Photos uploaded from the admin panel live on Supabase Storage (remote URL).
              unoptimized={original || !model.imageUrl.startsWith("/")}
              fill
              preload={preload}
              sizes={sizes}
              className="object-contain"
              style={model.maskBodyUrl ? masked(model.maskBodyUrl) : undefined}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
            />
            {tint && <TintLayers model={model} tint={tint} />}
          </span>
        </>
      )}
    </span>
  );
}
