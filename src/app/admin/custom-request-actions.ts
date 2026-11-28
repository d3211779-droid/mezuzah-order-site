"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/admin/session";
import { UUID_RE } from "@/lib/admin/orders";
import { isCustomRequestStatus } from "@/lib/custom-requests";

/** Changes the status of a custom design request. Only admins can; the database enforces it too. */
export async function updateCustomRequestStatus(requestId: string, status: string): Promise<{ ok: boolean }> {
  if (!UUID_RE.test(requestId) || !isCustomRequestStatus(status)) return { ok: false };
  const ctx = await getAdminContext();
  if (ctx.status !== "admin") return { ok: false };

  const { data, error } = await ctx.supabase
    .from("custom_design_requests")
    .update({ status })
    .eq("id", requestId)
    .select("id");
  if (error || !data?.length) return { ok: false };
  revalidatePath("/admin", "layout");
  return { ok: true };
}
