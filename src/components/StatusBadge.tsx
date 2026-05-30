import { STATUS_LABEL, PRIORITY_LABEL, type CRStatus, type CRPriority } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const styles: Record<CRStatus, string> = {
  submitted: "bg-blue-100 text-blue-800 border-blue-200",
  in_progress: "bg-yellow-100 text-yellow-800 border-yellow-200",
  completed: "bg-gray-200 text-gray-800 border-gray-300",
  approved: "bg-green-100 text-green-800 border-green-200",
  denied: "bg-red-100 text-red-800 border-red-200",
};

export function StatusBadge({ status, className }: { status: CRStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[status],
        className,
      )}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: CRPriority }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        priority === "urgent"
          ? "bg-red-50 text-red-700 border-red-200"
          : "bg-slate-50 text-slate-700 border-slate-200",
      )}
    >
      {PRIORITY_LABEL[priority] ?? priority}
    </span>
  );
}
