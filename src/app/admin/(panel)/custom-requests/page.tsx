import Link from "next/link";
import { connection } from "next/server";
import CustomRequestStatusBadge from "@/components/admin/CustomRequestStatusBadge";
import { formatOrderDate } from "@/lib/admin/orders";
import { CUSTOM_REQUEST_COLUMNS, customRequestStatusInfo, type CustomRequestRow } from "@/lib/custom-requests";
import { createSessionSupabase } from "@/lib/supabase/server";

// One column layout shared by the header row and every request (desktop only; phones get a stacked card).
const COLUMNS = "xl:grid-cols-[8.5rem_minmax(0,1.2fr)_8rem_minmax(0,1fr)_4rem_10rem]";

const MISSING_TABLE = new Set(["42P01", "PGRST205"]);

/** A label that is visible only in the stacked (phone / tablet) layout. */
function CellLabel({ children }: { children: string }) {
  return <span className="text-sm text-brown-soft xl:sr-only">{children}: </span>;
}

export default async function AdminCustomRequestsPage() {
  await connection();
  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("custom_design_requests")
    .select(CUSTOM_REQUEST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(300);
  const requests = (data ?? []) as CustomRequestRow[];

  return (
    <div>
      <h1 className="mb-5 text-2xl font-bold">בקשות לעיצוב אישי</h1>

      {error ? (
        <p role="alert" className="rounded-2xl border border-line bg-white p-6 text-center text-error">
          {MISSING_TABLE.has(error.code ?? "")
            ? "טבלת הבקשות עדיין לא קיימת. יש להריץ ב-Supabase את הקובץ supabase/custom-design-requests.sql."
            : "לא הצלחנו לטעון את הבקשות. רעננו את הדף ונסו שוב."}
        </p>
      ) : requests.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-brown-soft">עדיין אין בקשות לעיצוב אישי.</p>
      ) : (
        <>
          <div aria-hidden="true" className={`hidden gap-3 px-5 pb-2 text-sm font-bold text-brown-soft xl:grid ${COLUMNS}`}>
            <span>תאריך</span>
            <span>שם</span>
            <span>טלפון</span>
            <span>עסק</span>
            <span>כמות</span>
            <span>סטטוס</span>
          </div>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/custom-requests/${r.id}`}
                  data-request-row
                  className={`grid grid-cols-1 gap-1 rounded-2xl border border-s-4 border-line bg-white p-4 shadow-sm transition hover:border-gold sm:grid-cols-2 sm:gap-x-4 xl:items-center xl:gap-3 ${COLUMNS} ${customRequestStatusInfo(r.status).accent}`}
                >
                  <span className="text-sm text-brown-soft">
                    <span className="sr-only">תאריך: </span>
                    {formatOrderDate(r.created_at)}
                  </span>
                  <span className="min-w-0 break-words font-bold">
                    <span className="sr-only">שם: </span>
                    {r.full_name}
                  </span>
                  <span>
                    <CellLabel>טלפון</CellLabel>
                    <span dir="ltr">{r.phone}</span>
                  </span>
                  <span className="min-w-0 break-words">
                    <CellLabel>עסק</CellLabel>
                    {r.business_name ?? "—"}
                  </span>
                  <span>
                    <CellLabel>כמות</CellLabel>
                    {r.estimated_quantity ?? "—"}
                  </span>
                  <span className="mt-1 sm:mt-0">
                    <span className="sr-only">סטטוס: </span>
                    <CustomRequestStatusBadge status={r.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
