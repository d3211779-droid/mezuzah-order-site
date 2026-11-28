import { customRequestStatusInfo } from "@/lib/custom-requests";

export default function CustomRequestStatusBadge({ status }: { status: string }) {
  const info = customRequestStatusInfo(status);
  return (
    <span className={`inline-flex min-h-8 items-center rounded-full border px-3 text-sm font-bold ${info.badge}`}>
      {info.label}
    </span>
  );
}
