import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import CopyPhoneButton from "@/components/admin/CopyPhoneButton";
import CustomRequestStatusBadge from "@/components/admin/CustomRequestStatusBadge";
import CustomRequestStatusSelect from "@/components/admin/CustomRequestStatusSelect";
import { UUID_RE, formatOrderDate, whatsappUrl } from "@/lib/admin/orders";
import {
  CUSTOM_FILES_BUCKET,
  CUSTOM_REQUEST_COLUMNS,
  customRequestStatusInfo,
  type CustomRequestRow,
} from "@/lib/custom-requests";
import { createSessionSupabase } from "@/lib/supabase/server";

const card = "rounded-3xl border border-line bg-white p-5 shadow-sm";

/** How long the temporary link to a private file works. Refreshing the page creates a new one. */
const LINK_SECONDS = 60 * 60;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-0">
      <dt className="shrink-0 text-brown-soft">{label}</dt>
      <dd className="min-w-0 break-words text-left font-medium">{children}</dd>
    </div>
  );
}

/**
 * The attached file, through a temporary signed link to the private bucket (only an admin can create
 * one). The link always asks the browser to DOWNLOAD, so an uploaded file is never opened as a page.
 * Images also get a preview; a PDF is download only.
 */
async function Attachment({ supabase, request }: { supabase: SupabaseClient; request: CustomRequestRow }) {
  if (!request.file_url) {
    return (
      <p data-no-file className="text-brown-soft">
        לא צורף קובץ
      </p>
    );
  }
  const ext = request.file_url.split(".").pop() ?? "";
  const { data, error } = await supabase.storage
    .from(CUSTOM_FILES_BUCKET)
    .createSignedUrl(request.file_url, LINK_SECONDS, { download: `design-request-${request.id.slice(0, 8)}.${ext}` });
  if (error || !data?.signedUrl) {
    return (
      <p role="alert" className="font-medium text-error">
        צורף קובץ, אבל לא הצלחנו לטעון אותו. רעננו את הדף ונסו שוב.
      </p>
    );
  }
  return (
    <div>
      {ext !== "pdf" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          data-file-preview
          src={data.signedUrl}
          alt="הקובץ שצורף לבקשה"
          className="mb-4 max-h-96 w-full rounded-xl border border-line bg-paper object-contain p-2"
        />
      )}
      <a
        data-file-link
        href={data.signedUrl}
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-semibold transition hover:border-gold"
      >
        הורדת הקובץ ({ext.toUpperCase()})
      </a>
    </div>
  );
}

export default async function AdminCustomRequestPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("custom_design_requests")
    .select(CUSTOM_REQUEST_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    return (
      <p role="alert" className="rounded-2xl border border-line bg-white p-6 text-center text-error">
        לא הצלחנו לטעון את הבקשה. רעננו את הדף ונסו שוב.
      </p>
    );
  }
  if (!data) notFound();
  const r = data as CustomRequestRow;
  const whatsapp = whatsappUrl(r.phone);

  return (
    <div>
      <Link href="/admin/custom-requests" className="mb-4 inline-flex min-h-11 items-center font-medium text-gold-deep">
        ← חזרה לבקשות
      </Link>

      <div className={`mb-6 rounded-3xl border border-s-4 border-line bg-white p-5 shadow-sm ${customRequestStatusInfo(r.status).accent}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="min-w-0 break-words text-2xl font-bold">בקשה לעיצוב אישי – {r.full_name}</h1>
          <CustomRequestStatusBadge status={r.status} />
        </div>
        <p className="text-brown-soft">{formatOrderDate(r.created_at)}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="request-description" className={card}>
            <h2 id="request-description" className="mb-3 text-lg font-bold">
              תיאור הבקשה
            </h2>
            <p data-request-description className="whitespace-pre-wrap break-words leading-7">
              {r.description}
            </p>
          </section>

          <section aria-labelledby="request-file" className={card}>
            <h2 id="request-file" className="mb-3 text-lg font-bold">
              קובץ מצורף
            </h2>
            <Attachment supabase={supabase} request={r} />
          </section>
        </div>

        <div className="min-w-0 space-y-6">
          <section aria-labelledby="request-details" className={card}>
            <h2 id="request-details" className="mb-2 text-lg font-bold">
              פרטי הפונה
            </h2>
            <dl>
              <Row label="שם">{r.full_name}</Row>
              <Row label="טלפון">
                <a href={`tel:${r.phone}`} dir="ltr" className="text-gold-deep underline">
                  {r.phone}
                </a>
              </Row>
              <Row label="שם העסק">{r.business_name ?? "—"}</Row>
              <Row label="כמות משוערת">{r.estimated_quantity ?? "—"}</Row>
              <Row label="נשלחה">{formatOrderDate(r.created_at)}</Row>
              <Row label="עודכנה">{formatOrderDate(r.updated_at)}</Row>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <CopyPhoneButton phone={r.phone} />
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-semibold transition hover:border-gold"
                >
                  פתח שיחה ב-WhatsApp
                </a>
              )}
            </div>
          </section>

          <section aria-labelledby="request-manage" className={card}>
            <h2 id="request-manage" className="mb-4 text-lg font-bold">
              ניהול הבקשה
            </h2>
            <p className="mb-1 text-brown-soft">סטטוס</p>
            <CustomRequestStatusSelect requestId={r.id} status={r.status} />
          </section>
        </div>
      </div>
    </div>
  );
}
