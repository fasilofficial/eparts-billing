import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { fmtMoney, type Bill } from "@/lib/store";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function SalesPulseChart({ bills }: { bills: Bill[] }) {
  const [granularity, setGranularity] = useState<"daily" | "monthly">("daily");

  const { data, periodTotal } = useMemo(() => {
    const now = new Date();
    if (granularity === "daily") {
      const buckets: { key: string; label: string; revenue: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
        buckets.push({ key, label, revenue: 0 });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      for (const bill of bills) {
        const k = new Date(bill.createdAt).toISOString().slice(0, 10);
        const bucket = map.get(k);
        if (bucket) bucket.revenue += bill.total;
      }
      const total = buckets.reduce((s, b) => s + b.revenue, 0);
      return { data: buckets, periodTotal: total };
    }

    const buckets: { key: string; label: string; revenue: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      buckets.push({ key, label, revenue: 0 });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const bill of bills) {
      const d = new Date(bill.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = map.get(key);
      if (bucket) bucket.revenue += bill.total;
    }
    const total = buckets.reduce((s, b) => s + b.revenue, 0);
    return { data: buckets, periodTotal: total };
  }, [bills, granularity]);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">Sales pulse</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {granularity === "daily" ? "Last 30 days" : "Last 12 months"} · Total{" "}
            <span className="font-semibold text-foreground num">{fmtMoney(periodTotal)}</span>
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setGranularity("daily")}
            className={`rounded px-2.5 py-1 transition ${
              granularity === "daily"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Daily
          </button>
          <button
            type="button"
            onClick={() => setGranularity("monthly")}
            className={`rounded px-2.5 py-1 transition ${
              granularity === "monthly"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      <ChartContainer config={chartConfig} className="mt-5 aspect-[16/7] max-h-[280px] w-full">
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.35} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            tick={{ fontSize: 10 }}
          />
          <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 10 }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--color-revenue)"
            fill="var(--color-revenue)"
            fillOpacity={0.18}
            strokeWidth={2}
          />
        </AreaChart>
      </ChartContainer>
    </section>
  );
}
