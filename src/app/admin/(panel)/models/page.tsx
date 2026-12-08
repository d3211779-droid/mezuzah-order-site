import { connection } from "next/server";
import ModelsManager from "@/components/admin/ModelsManager";
import { MODEL_COLUMNS, MODEL_COLUMNS_WITH_FILL, type AdminModel } from "@/lib/admin/catalog";
import { createSessionSupabase } from "@/lib/supabase/server";

export default async function AdminModelsPage() {
  await connection();
  const supabase = await createSessionSupabase();
  const read = (columns: string) => supabase.from("models").select(columns).order("sort_order").order("created_at");
  let { data, error } = await read(MODEL_COLUMNS_WITH_FILL);
  if (error?.code === "42703") {
    // supabase/fill-options.sql was not run yet: read without allows_fill (the switch is then disabled).
    ({ data, error } = await read(MODEL_COLUMNS));
  }
  if (error) {
    console.error(`[adminModels] could not read models | code=${error.code ?? "-"} | message=${error.message ?? "-"}`);
  }
  // 42703 = column does not exist: supabase/prices.sql has not been run yet.
  const needsPricesSql = error?.code === "42703";

  return (
    <div>
      <h1 className="mb-5 text-2xl font-bold">דגמים</h1>
      {needsPricesSql ? (
        <section role="alert" className="rounded-3xl border border-gold bg-[#fbf6ed] p-5">
          <h2 className="mb-2 text-lg font-bold">צריך להפעיל את המחירים במסד הנתונים</h2>
          <p className="text-brown-soft">
            יש להריץ פעם אחת את הקובץ <code dir="ltr">supabase/prices.sql</code> ב-Supabase (SQL Editor) ואז לרענן את הדף.
          </p>
        </section>
      ) : error ? (
        <p role="alert" className="rounded-2xl border border-line bg-white p-6 text-center text-error">
          לא הצלחנו לטעון את הנתונים. רעננו את הדף ונסו שוב.
        </p>
      ) : (
        <ModelsManager models={(data ?? []) as unknown as AdminModel[]} />
      )}
    </div>
  );
}
