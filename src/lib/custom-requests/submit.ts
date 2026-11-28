"use client";

import { getBrowserSupabase } from "@/lib/supabase/browser";
import { normalizePhone } from "@/lib/validation";
import { CUSTOM_FILES_BUCKET, parseQuantity, type CustomRequestValues } from "./index";
import { FILE_MIME, type FileExtension } from "./file";

export type UploadFileResult = { ok: true; path: string } | { ok: false };

/** Uploads the attachment to the PRIVATE bucket. The browser chooses a random name; the customer's file name is not kept. */
export async function uploadDesignFile(file: File, ext: FileExtension): Promise<UploadFileResult> {
  try {
    const path = `requests/${crypto.randomUUID()}.${ext}`;
    const contentType = FILE_MIME[ext];
    // A new Blob with an explicit type: for a File, supabase-js takes the type from the file itself.
    const { error } = await getBrowserSupabase()
      .storage.from(CUSTOM_FILES_BUCKET)
      .upload(path, new Blob([file], { type: contentType }), { contentType, upsert: false });
    if (error) {
      console.error("[uploadDesignFile] upload failed:", error);
      return { ok: false };
    }
    return { ok: true, path };
  } catch (err) {
    console.error("[uploadDesignFile] could not reach Supabase:", err);
    return { ok: false };
  }
}

export type SubmitRequestResult = { ok: true } | { ok: false; reason: "invalid_file" | "failed" };

/**
 * Saves the request through create_custom_design_request() - the only write customers are allowed.
 * No price, no cart and no order are involved.
 */
export async function submitCustomRequest(
  values: CustomRequestValues,
  filePath: string | null,
  clientToken: string,
): Promise<SubmitRequestResult> {
  try {
    const { data, error } = await getBrowserSupabase().rpc("create_custom_design_request", {
      p_full_name: values.fullName.trim(),
      p_phone: normalizePhone(values.phone.trim()),
      p_description: values.description.trim(),
      p_business_name: values.businessName.trim() || null,
      p_estimated_quantity: parseQuantity(values.quantity) ?? null,
      p_file_path: filePath,
      p_client_token: clientToken,
    });
    if (error) {
      console.error("[submitCustomRequest] create_custom_design_request failed:", error);
      return { ok: false, reason: `${error.message ?? ""}`.includes("invalid_file") ? "invalid_file" : "failed" };
    }
    // Success only when the database really returned the id of a saved request.
    if (typeof data !== "string" || !data) {
      console.error("[submitCustomRequest] unexpected response:", data);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  } catch (err) {
    console.error("[submitCustomRequest] could not reach Supabase:", err);
    return { ok: false, reason: "failed" };
  }
}
