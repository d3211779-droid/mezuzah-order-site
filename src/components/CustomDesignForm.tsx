"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  CUSTOM_REQUEST_FIELD_ORDER,
  MAX_BUSINESS_NAME,
  MAX_DESCRIPTION,
  validateCustomRequest,
  type CustomRequestFieldKey,
  type CustomRequestValues,
} from "@/lib/custom-requests";
import { FILE_ACCEPT, checkDesignFile, type FileExtension } from "@/lib/custom-requests/file";
import { submitCustomRequest, uploadDesignFile } from "@/lib/custom-requests/submit";

const EMPTY: CustomRequestValues = { fullName: "", phone: "", businessName: "", quantity: "", description: "" };

// Prefixed ids: Next keeps previous pages in the DOM (hidden), and the checkout also has "fullName" / "phone".
const domId = (key: CustomRequestFieldKey | "file") => `custom-${key}`;

const inputClass = (invalid: boolean) =>
  `w-full min-h-12 rounded-xl border bg-paper px-4 py-3 text-base outline-none transition focus:border-gold focus:ring-2 focus:ring-gold-soft ${
    invalid ? "border-error" : "border-[#dccfbd]"
  }`;

type Attachment = { file: File; ext: FileExtension };

function Field({
  name,
  label,
  required = false,
  help,
  error,
  children,
}: {
  name: CustomRequestFieldKey;
  label: string;
  required?: boolean;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={domId(name)} className="mb-2 block font-medium">
        {label}{" "}
        {required ? <span className="text-error">*</span> : <span className="text-sm font-normal text-brown-soft">(לא חובה)</span>}
      </label>
      {help && (
        <p id={`${domId(name)}-help`} className="mb-2 text-sm leading-6 text-brown-soft">
          {help}
        </p>
      )}
      {children}
      {error && (
        <p id={`${domId(name)}-error`} role="alert" className="mt-2 text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Success({ onAgain }: { onAgain: () => void }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    ref.current?.focus();
  }, []);

  return (
    <section
      ref={ref}
      tabIndex={-1}
      data-custom-success
      className="rounded-3xl border border-line bg-white p-6 text-center shadow-sm outline-none md:p-8"
    >
      <div
        aria-hidden="true"
        className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gold-soft text-3xl text-gold-deep"
      >
        ✓
      </div>
      <h2 className="text-xl font-bold leading-8">קיבלנו את הבקשה ונחזור אליכם לבדיקת העיצוב והצעת מחיר.</h2>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/design"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-gold px-6 font-bold text-white transition hover:bg-[#9c7a3e]"
        >
          חזרה לבחירת הדגמים
        </Link>
        <button
          type="button"
          onClick={onAgain}
          className="min-h-12 rounded-2xl border-2 border-gold px-6 font-semibold text-gold-deep transition hover:bg-[#fbf6ed]"
        >
          שליחת בקשה נוספת
        </button>
      </div>
    </section>
  );
}

export default function CustomDesignForm() {
  const [values, setValues] = useState<CustomRequestValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<CustomRequestFieldKey, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [checkingFile, setCheckingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // Counts file selections, so a slow check of an old file can never replace a newer choice.
  const fileRequest = useRef(0);
  // A file that was already uploaded is not uploaded again when only the saving step is retried.
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  // One token per distinct request: a double click or a retry never creates a second request.
  const attempt = useRef<{ signature: string; token: string } | null>(null);
  const inFlight = useRef(false);

  // Leaving the page after a successful send: the next visit starts with an empty form again.
  useLayoutEffect(() => () => setSent(false), []);

  const errors = validateCustomRequest(values);
  const shown = (key: CustomRequestFieldKey) => (attempted || touched[key] ? errors[key] : undefined);
  const update = (key: CustomRequestFieldKey, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const blur = (key: CustomRequestFieldKey) => setTouched((t) => ({ ...t, [key]: true }));

  /** The common attributes of a text field. */
  const bind = (key: CustomRequestFieldKey, hasHelp = false) => ({
    id: domId(key),
    value: values[key],
    onBlur: () => blur(key),
    "aria-invalid": !!shown(key),
    "aria-describedby":
      [hasHelp ? `${domId(key)}-help` : null, shown(key) ? `${domId(key)}-error` : null].filter(Boolean).join(" ") || undefined,
    className: inputClass(!!shown(key)),
  });

  function removeFile() {
    fileRequest.current += 1;
    setAttachment(null);
    setFileError(null);
    setCheckingFile(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const request = ++fileRequest.current;
    setAttachment(null);
    setFileError(null);
    setNotice(null);
    if (!file) return;
    setCheckingFile(true);
    const result = await checkDesignFile(file);
    if (request !== fileRequest.current) return;
    setCheckingFile(false);
    if (result.ok) setAttachment({ file, ext: result.ext });
    else {
      setFileError(result.error);
      e.target.value = "";
    }
  }

  function focusField(id: string) {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current || checkingFile) return;
    setAttempted(true);
    setNotice(null);

    const firstInvalid = CUSTOM_REQUEST_FIELD_ORDER.find((key) => errors[key]);
    if (firstInvalid) return focusField(domId(firstInvalid));
    // A rejected file is never dropped silently: the customer picks another one or removes it.
    if (fileError) return focusField(domId("file"));

    inFlight.current = true;
    setSaving(true);
    const finish = (message: string | null) => {
      inFlight.current = false;
      setSaving(false);
      setNotice(message);
    };

    let path: string | null = null;
    if (attachment) {
      if (uploaded.current?.file !== attachment.file) {
        const upload = await uploadDesignFile(attachment.file, attachment.ext);
        if (!upload.ok) return finish("לא הצלחנו להעלות את הקובץ. נסו שוב, או הסירו את הקובץ ושלחו בלעדיו.");
        uploaded.current = { file: attachment.file, path: upload.path };
      }
      path = uploaded.current.path;
    }

    const signature = JSON.stringify([values, path]);
    if (attempt.current?.signature !== signature) attempt.current = { signature, token: crypto.randomUUID() };
    const result = await submitCustomRequest(values, path, attempt.current.token);

    if (!result.ok) {
      if (result.reason === "invalid_file") uploaded.current = null; // upload it again on the next try
      return finish("לא הצלחנו לשלוח את הבקשה. הפרטים נשמרו בטופס – נסו שוב.");
    }

    finish(null);
    setValues(EMPTY);
    setTouched({});
    setAttempted(false);
    removeFile();
    uploaded.current = null;
    attempt.current = null;
    setSent(true);
  }

  if (sent) return <Success onAgain={() => setSent(false)} />;

  return (
    <form noValidate onSubmit={handleSubmit} className="rounded-3xl border border-line bg-white p-4 shadow-sm sm:p-6 md:p-7">
      <div className="space-y-5">
        <Field name="fullName" label="שם מלא" required error={shown("fullName")}>
          <input
            {...bind("fullName")}
            type="text"
            autoComplete="name"
            maxLength={100}
            onChange={(e) => update("fullName", e.target.value)}
          />
        </Field>

        <Field name="phone" label="טלפון" required error={shown("phone")}>
          <input
            {...bind("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="050-1234567"
            onChange={(e) => update("phone", e.target.value)}
            className={`${inputClass(!!shown("phone"))} text-right`}
          />
        </Field>

        <Field name="businessName" label="שם העסק" error={shown("businessName")}>
          <input
            {...bind("businessName")}
            type="text"
            autoComplete="organization"
            maxLength={MAX_BUSINESS_NAME}
            onChange={(e) => update("businessName", e.target.value)}
          />
        </Field>

        <Field
          name="quantity"
          label="כמה מזוזות תרצו בערך?"
          help="הכמות אינה מחייבת ותעזור לנו להכין הצעת מחיר מתאימה."
          error={shown("quantity")}
        >
          <input
            {...bind("quantity", true)}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="לדוגמה: 1, 5, 20"
            onChange={(e) => update("quantity", e.target.value)}
            className={`${inputClass(!!shown("quantity"))} max-w-44`}
          />
        </Field>

        <Field
          name="description"
          label="ספרו לנו מה תרצו ליצור"
          required
          help="לדוגמה: לוגו של העסק, סמל, שם, הקדשה או רעיון מיוחד."
          error={shown("description")}
        >
          <textarea
            {...bind("description", true)}
            rows={5}
            maxLength={MAX_DESCRIPTION}
            placeholder="תארו לנו את הרעיון שלכם..."
            onChange={(e) => update("description", e.target.value)}
          />
        </Field>

        <div>
          <label htmlFor={domId("file")} className="mb-2 block font-medium">
            יש לכם לוגו, סמל או תמונה לדוגמה? <span className="text-sm font-normal text-brown-soft">(לא חובה)</span>
          </label>
          <p id={`${domId("file")}-intro`} className="mb-2 text-sm leading-6 text-brown-soft">
            צרפו קובץ כדי שנוכל להבין טוב יותר את העיצוב שתרצו.
          </p>
          <div
            className={`flex flex-col gap-3 rounded-xl border border-dashed bg-paper p-3 sm:flex-row sm:items-center ${
              fileError ? "border-error" : "border-[#dccfbd]"
            }`}
          >
            {attachment && (
              <div data-file-selected className="min-w-0 flex-1">
                <p className="text-sm text-brown-soft">הקובץ שנבחר:</p>
                <p className="break-all font-bold">
                  <bdi>{attachment.file.name}</bdi>
                </p>
              </div>
            )}
            {/* The real file input lies invisibly over the button, so clicking, the keyboard and drag & drop work on it. */}
            <div
              className={`relative flex min-h-12 items-center justify-center rounded-lg bg-cream-deep px-4 text-center font-semibold transition hover:bg-gold-soft has-[:disabled]:opacity-60 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold ${
                attachment ? "shrink-0" : "w-full"
              }`}
            >
              <span aria-hidden="true">{attachment ? "החלפת קובץ" : "צרפו לוגו או תמונה"}</span>
              <input
                ref={fileInput}
                id={domId("file")}
                type="file"
                accept={FILE_ACCEPT}
                onChange={onFileChange}
                disabled={saving}
                title={attachment ? "החלפת קובץ" : "צרפו לוגו או תמונה"}
                aria-invalid={!!fileError}
                aria-describedby={`${domId("file")}-intro ${domId("file")}-help`}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 file:cursor-pointer disabled:cursor-not-allowed"
              />
            </div>
          </div>
          <p id={`${domId("file")}-help`} className="mt-2 text-sm text-brown-soft">
            אפשר להעלות JPG, PNG או PDF, עד 10MB.
          </p>
          {checkingFile && (
            <p role="status" className="mt-2 text-sm text-brown-soft">
              בודקים את הקובץ…
            </p>
          )}
          {fileError && (
            <p role="alert" data-file-error className="mt-2 text-sm font-medium text-error">
              {fileError}
            </p>
          )}
          {(attachment || fileError) && !saving && (
            <button type="button" onClick={removeFile} className="mt-1 min-h-11 font-semibold text-gold-deep underline underline-offset-4">
              {attachment ? "הסרת הקובץ" : "המשך בלי קובץ"}
            </button>
          )}
        </div>
      </div>

      {attempted && Object.keys(errors).length > 0 && (
        <p role="alert" className="mt-5 text-sm font-medium text-error">
          יש להשלים את השדות המסומנים לפני השליחה.
        </p>
      )}
      {notice && (
        <p role="alert" data-custom-notice className="mt-5 rounded-xl border border-gold bg-[#fbf6ed] p-4 font-medium">
          {notice}
        </p>
      )}

      <button
        type="submit"
        disabled={saving || checkingFile}
        className="mt-6 min-h-14 w-full rounded-2xl bg-gold px-6 text-lg font-bold text-white transition hover:bg-[#9c7a3e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? "שולח…" : "שליחת בקשה"}
      </button>
    </form>
  );
}
