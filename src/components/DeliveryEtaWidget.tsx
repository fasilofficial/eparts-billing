import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarClock, ArrowUpRight } from "lucide-react";
import { fmtDate, type Repair } from "@/lib/store";

export function DeliveryEtaWidget({
  repairs,
  repairsRoute,
}: {
  repairs: Repair[];
  repairsRoute: "/admin/repairs" | "/branch/repairs";
}) {
  const dueItems = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(today);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
    tomorrowEnd.setHours(23, 59, 59, 999);

    const list: Array<{
      repairNumber: string;
      customerName: string;
      device: string;
      status: string;
      assignedTo: string;
      eta: string;
      dueLabel: "Overdue" | "Due Today" | "Due Tomorrow";
      dueTone: string;
    }> = [];

    for (const r of repairs) {
      for (const item of r.items) {
        const st = item.status || "Open";
        if (st === "Delivered" || st === "Cancelled") continue;
        if (!item.expectedCompletionDate) continue;
        const etaDate = new Date(item.expectedCompletionDate);
        if (Number.isNaN(etaDate.getTime())) continue;
        const etaDay = new Date(etaDate);
        etaDay.setHours(0, 0, 0, 0);

        if (etaDate <= tomorrowEnd) {
          let dueLabel: "Overdue" | "Due Today" | "Due Tomorrow" = "Due Tomorrow";
          let dueTone = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300";
          if (etaDay < today) {
            dueLabel = "Overdue";
            dueTone = "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300";
          } else if (etaDay.getTime() === today.getTime()) {
            dueLabel = "Due Today";
            dueTone = "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300";
          }
          list.push({
            repairNumber: r.number,
            customerName: r.customerName,
            device: `${item.brand} ${item.item}`.trim(),
            status: st,
            assignedTo: item.assignedTo || "Unassigned",
            eta: item.expectedCompletionDate,
            dueLabel,
            dueTone,
          });
        }
      }
    }

    return list.sort((a, b) => new Date(a.eta).getTime() - new Date(b.eta).getTime());
  }, [repairs]);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-4 text-muted-foreground" />
          <h2 className="font-display text-xl">Delivery ETA</h2>
        </div>
        <Link
          to={repairsRoute}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Repairs <ArrowUpRight className="size-3" />
        </Link>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Open service jobs overdue or due by tomorrow.
      </p>

      <div className="mt-4 space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {dueItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
            No overdue or imminent repair deliveries.
          </div>
        ) : (
          dueItems.map((row, idx) => (
            <div
              key={`${row.repairNumber}-${idx}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background px-3 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {row.device}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    · {row.repairNumber}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {row.customerName} · {row.assignedTo} · {row.status}
                </div>
              </div>
              <div className="shrink-0 text-right space-y-1">
                <span
                  className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${row.dueTone}`}
                >
                  {row.dueLabel}
                </span>
                <div className="text-[11px] text-muted-foreground">{fmtDate(row.eta)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
