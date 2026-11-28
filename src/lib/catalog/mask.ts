import type { CSSProperties } from "react";

/** Positions a layer exactly over the (object-contain) photo and cuts it with an alpha mask. */
export function masked(url: string): CSSProperties {
  return {
    maskImage: `url(${url})`,
    maskSize: "contain",
    maskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskImage: `url(${url})`,
    WebkitMaskSize: "contain",
    WebkitMaskRepeat: "no-repeat",
    WebkitMaskPosition: "center",
  };
}

/**
 * The outline mask of a photo that ships with the site, for places that only keep the photo's address
 * (past orders). Uploaded photos have none and are shown as they are.
 */
export function builtInOutline(imageUrl: string): string | null {
  const match = /^\/images\/mezuzahs\/([\w-]+)\.jpg$/.exec(imageUrl);
  return match ? `/images/mezuzahs/masks/${match[1]}-body.png` : null;
}
