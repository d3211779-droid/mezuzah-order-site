"use client";

import { useState, useTransition } from "react";
import { updateCustomRequestStatus } from "@/app/admin/custom-request-actions";
import { CUSTOM_REQUEST_STATUSES, customRequestStatusInfo, type CustomRequestStatus } from "@/lib/custom-requests";

/** Big, colour-coded status control (like the one of orders). Saves immediately when changed. */
export default function CustomRequestStatusSelect({ requestId, status }: { requestId: string; status: CustomRequestStatus }) {
  const [value, setValue] = useState<CustomRequestStatus>(status);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const info = customRequestStatusInfo(value);

  function onChange(next: CustomRequestStatus) {
    const previous = value;
    setValue(next);
    setFailed(false);
    startTransition(async () => {
      const result = await updateCustomRequestStatus(requestId, next);
      if (!result.ok) {
        setValue(previous);
        setFailed(true);
      }
    });
  }

  return (
    <div>
      <label className="sr-only" htmlFor={`request-status-${requestId}`}>
        סטטוס הבקשה
      </label>
      <select
        id={`request-status-${requestId}`}
        value={value}
        disabled={pending}
        onChange={(e) => onChange(e.target.value as CustomRequestStatus)}
        className={`min-h-12 w-full cursor-pointer rounded-xl border-2 px-4 text-base font-bold outline-none focus:ring-2 focus:ring-gold-soft disabled:cursor-wait disabled:opacity-60 ${info.badge}`}
      >
        {CUSTOM_REQUEST_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      {failed && (
        <p role="alert" className="mt-1 text-sm font-medium text-error">
          לא הצלחנו לעדכן את הסטטוס. נסו שוב.
        </p>
      )}
    </div>
  );
}
