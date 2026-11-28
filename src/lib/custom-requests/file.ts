/**
 * The optional logo / photo of a custom design request.
 *
 * These browser checks are for a friendly message only - they can be bypassed. What actually
 * protects the site: the bucket is private, limits size and type, accepts only
 * requests/<random uuid>.<png|jpg|pdf>, and every admin link downloads the file.
 * SVG is deliberately not accepted (it can carry scripts).
 */
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // same as the bucket's file_size_limit

export type FileExtension = "png" | "jpg" | "pdf";

export const FILE_MIME: Record<FileExtension, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  pdf: "application/pdf",
};

export const FILE_ACCEPT = ".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf";

const TYPE_ERROR = "אפשר לצרף רק קובץ PNG, JPG או PDF.";

function extensionOf(name: string): FileExtension | null {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (ext === "jpeg") return "jpg";
  return ext === "png" || ext === "jpg" || ext === "pdf" ? ext : null;
}

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((b, i) => bytes[i] === b);

export type FileCheck = { ok: true; ext: FileExtension } | { ok: false; error: string };

/** Checks the size, the extension and that the content really is what the extension says. */
export async function checkDesignFile(file: File): Promise<FileCheck> {
  const ext = extensionOf(file.name);
  if (!ext) return { ok: false, error: TYPE_ERROR };
  if (file.size === 0) return { ok: false, error: "הקובץ ריק. נסו קובץ אחר." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "הקובץ גדול מדי – אפשר לצרף קובץ של עד 10MB." };

  try {
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const matches =
      ext === "png"
        ? startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        : ext === "jpg"
          ? startsWith(head, [0xff, 0xd8, 0xff])
          : startsWith(head, [0x25, 0x50, 0x44, 0x46]); // %PDF
    if (!matches) return { ok: false, error: "תוכן הקובץ לא מתאים לסוג שלו. נסו קובץ אחר." };
  } catch {
    return { ok: false, error: "לא הצלחנו לקרוא את הקובץ. נסו לבחור אותו שוב." };
  }
  return { ok: true, ext };
}
