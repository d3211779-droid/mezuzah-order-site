/**
 * Custom design requests ("עיצוב אישי"): a request for a quote, completely separate from the cart
 * and from orders. Plain TypeScript, shared by the customer form and the admin panel.
 * The same limits are enforced again by the database (supabase/custom-design-requests.sql).
 */
import { normalizePhone, validateCustomer } from "@/lib/validation";

export const CUSTOM_FILES_BUCKET = "custom-design-files";

export const MAX_BUSINESS_NAME = 120;
export const MAX_DESCRIPTION = 3000;
export const MIN_DESCRIPTION = 2;
export const MAX_ESTIMATED_QUANTITY = 100000;

export type CustomRequestValues = {
  fullName: string;
  phone: string;
  businessName: string;
  /** As typed; empty = not given. */
  quantity: string;
  description: string;
};

export type CustomRequestFieldKey = "fullName" | "phone" | "businessName" | "quantity" | "description";

export const CUSTOM_REQUEST_FIELD_ORDER: CustomRequestFieldKey[] = [
  "fullName",
  "phone",
  "businessName",
  "quantity",
  "description",
];

/** null = left empty, undefined = not a valid quantity. */
export function parseQuantity(raw: string): number | null | undefined {
  const text = raw.trim();
  if (!text) return null;
  if (!/^\d{1,6}$/.test(text)) return undefined;
  const n = Number(text);
  return n >= 1 && n <= MAX_ESTIMATED_QUANTITY ? n : undefined;
}

export function validateCustomRequest(values: CustomRequestValues): Partial<Record<CustomRequestFieldKey, string>> {
  // Name and phone follow exactly the same rules as the checkout.
  const errors: Partial<Record<CustomRequestFieldKey, string>> = { ...validateCustomer(values) };
  if (!errors.phone && !/^[0-9+\-\s().]{9,20}$/.test(normalizePhone(values.phone.trim()))) {
    errors.phone = "מספר הטלפון אינו תקין (לדוגמה: 050-1234567)";
  }
  if (values.fullName.trim().length > 100) errors.fullName = "השם ארוך מדי";
  if (values.businessName.trim().length > MAX_BUSINESS_NAME) errors.businessName = `עד ${MAX_BUSINESS_NAME} תווים`;
  if (parseQuantity(values.quantity) === undefined) errors.quantity = "יש להזין כמות במספרים בלבד, לדוגמה: 1, 5 או 20.";
  const description = values.description.trim();
  if (description.length < MIN_DESCRIPTION) errors.description = "יש לתאר בקצרה את הבקשה";
  else if (description.length > MAX_DESCRIPTION) errors.description = `עד ${MAX_DESCRIPTION} תווים`;
  return errors;
}

export type CustomRequestStatus = "new" | "in_progress" | "quote_sent" | "approved" | "closed";

export const CUSTOM_REQUEST_STATUSES: { value: CustomRequestStatus; label: string; badge: string; accent: string }[] = [
  { value: "new", label: "חדשה", badge: "bg-[#fff1cc] text-[#7a5600] border-[#ecd48a]", accent: "border-s-[#e3b94d]" },
  { value: "in_progress", label: "בטיפול", badge: "bg-[#dcebf7] text-[#24506f] border-[#a9c9e3]", accent: "border-s-[#7fb0d6]" },
  { value: "quote_sent", label: "נשלחה הצעת מחיר", badge: "bg-[#ece4f5] text-[#523a72] border-[#cbb9e2]", accent: "border-s-[#a98fca]" },
  { value: "approved", label: "אושרה", badge: "bg-[#e0f0dc] text-[#2f5f27] border-[#aed3a4]", accent: "border-s-[#82bb74]" },
  { value: "closed", label: "סגורה", badge: "bg-[#ece8e1] text-[#5c5148] border-[#d3ccc1]", accent: "border-s-[#b9b0a4]" },
];

export const isCustomRequestStatus = (value: unknown): value is CustomRequestStatus =>
  CUSTOM_REQUEST_STATUSES.some((s) => s.value === value);

export const customRequestStatusInfo = (status: string) =>
  CUSTOM_REQUEST_STATUSES.find((s) => s.value === status) ?? CUSTOM_REQUEST_STATUSES[0];

/** A row of `custom_design_requests` as the admin reads it. */
export type CustomRequestRow = {
  id: string;
  full_name: string;
  phone: string;
  business_name: string | null;
  estimated_quantity: number | null;
  description: string;
  /** Path inside the private bucket (not a public URL). */
  file_url: string | null;
  status: CustomRequestStatus;
  created_at: string;
  updated_at: string;
};

export const CUSTOM_REQUEST_COLUMNS =
  "id, full_name, phone, business_name, estimated_quantity, description, file_url, status, created_at, updated_at";
