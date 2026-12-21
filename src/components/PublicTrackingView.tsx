import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useStore, fmtDate, fmtMoney, type Branch, type Repair, type RepairItem } from "@/lib/store";
import { Search, Wrench, Calendar, UserCheck, ShieldCheck, PackageCheck, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type PublicRepair = Omit<Repair, "items"> & {
  items: Omit<RepairItem, "deviceLock" | "internalComponents" | "partsCost">[];
};

const statusStepIndex: Record<string, number> = {
  Open: 0,
  "In Progress": 1,
  "Waiting for Parts": 1,
  Ready: 2,
  Delivered: 3,
};

export function PublicTrackingView({ initialNumber }: { initialNumber?: string }) {
  const { getPublicRepairTracking, shopSettings } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialNumber || "");
  const [loading, setLoading] = useState(Boolean(initialNumber));
  const [notFound, setNotFound] = useState(false);
  const [result, setResult] = useState<{ repair: PublicRepair; branch?: Branch } | null>(null);

  useEffect(() => {
    if (!initialNumber) {
      setResult(null);
      setNotFound(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setNotFound(false);
    getPublicRepairTracking(initialNumber)
      .then((res) => {
        if (!active) return;
        if (res) {
          setResult(res);
          setNotFound(false);
        } else {
          setResult(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialNumber]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    navigate({ to: "/track/$repairNumber", params: { repairNumber: clean } });
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Shop Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          {shopSettings.logoUrl && (
            <img
              src={shopSettings.logoUrl}
              alt={shopSettings.shopName}
              className="h-14 w-auto object-contain"
            />
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {shopSettings.shopName}
          </h1>
          <p className="text-xs text-muted-foreground">
            Live Repair Status & Service Tracker
          </p>
        </div>

        {/* Lookup Search */}
        <form
          onSubmit={handleLookup}
          className="flex gap-2 rounded-xl border border-border bg-card p-3 shadow-sm"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter repair ticket number (e.g. REP-1001)"
              className="pl-9"
            />
          </div>
          <Button type="submit">Track</Button>
        </form>

        {loading && (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Looking up repair ticket...
          </div>
        )}

        {!loading && notFound && (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center space-y-1">
            <div className="font-medium">Ticket not found</div>
            <p className="text-sm text-muted-foreground">
              Please check your repair number (e.g. REP-1001) and try again.
            </p>
          </div>
        )}

        {!loading && result && (
          <div className="space-y-4">
            {/* Ticket Summary */}
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
                    Repair Ticket
                  </div>
                  <div className="font-display text-2xl font-bold">{result.repair.number}</div>
                </div>
                <span className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold">
                  {result.repair.status}
                </span>
              </div>
              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 pt-2 border-t border-border">
                <div>
                  Customer: <span className="text-foreground font-medium">{result.repair.customerName}</span>
                </div>
                <div>
                  Submitted: <span className="text-foreground font-medium">{fmtDate(result.repair.entryDate || result.repair.createdAt)}</span>
                </div>
                {result.branch && (
                  <div>
                    Branch: <span className="text-foreground font-medium">{result.branch.name}</span>
                  </div>
                )}
                {shopSettings.phone && (
                  <div className="flex items-center gap-1">
                    <Phone className="size-3" />
                    <a href={`tel:${shopSettings.phone}`} className="text-primary hover:underline">
                      {shopSettings.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Per-Item Status Cards */}
            {result.repair.items.map((item, idx) => {
              const st = item.status || "Open";
              const stepIdx = statusStepIndex[st] ?? 0;
              const isCancelled = st === "Cancelled";
              return (
                <div
                  key={item.id ?? idx}
                  className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="size-4 text-primary" />
                      <div className="font-semibold text-base">
                        {item.brand} {item.item} {item.quantity > 1 ? `×${item.quantity}` : ""}
                      </div>
                    </div>
                    <span className="rounded-md border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-semibold">
                      {st}
                    </span>
                  </div>

                  {/* Progress Steps */}
                  {!isCancelled && (
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                      {["Received", "In Repair", "Ready", "Delivered"].map((label, i) => (
                        <div key={label} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              i <= stepIdx ? "bg-primary" : "bg-muted"
                            }`}
                          />
                          <div
                            className={
                              i <= stepIdx ? "font-medium text-foreground" : "text-muted-foreground"
                            }
                          >
                            {label}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="size-3.5" />
                      Technician: <span className="text-foreground">{item.assignedTo || "Unassigned"}</span>
                    </div>
                    {item.expectedCompletionDate && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="size-3.5" />
                        Expected Delivery:{" "}
                        <span className="text-foreground">{fmtDate(item.expectedCompletionDate)}</span>
                      </div>
                    )}
                    {item.underWarranty && (
                      <div className="flex items-center gap-1.5 text-emerald-600">
                        <ShieldCheck className="size-3.5" />
                        {item.warrantyPeriod && item.warrantyPeriod !== "No Warranty"
                          ? `Warranty: ${item.warrantyPeriod}`
                          : "Under Warranty"}
                      </div>
                    )}
                    {item.accessories && item.accessories.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <PackageCheck className="size-3.5" />
                        Accessories: <span className="text-foreground">{item.accessories.join(", ")}</span>
                      </div>
                    )}
                  </div>

                  {item.issues.length > 0 && (
                    <div className="text-xs">
                      <span className="text-muted-foreground">Reported Issues: </span>
                      <span>{item.issues.join(", ")}</span>
                    </div>
                  )}

                  {(item.serviceCost ?? 0) > 0 && (
                    <div className="text-xs border-t border-border pt-2 flex justify-between">
                      <span className="text-muted-foreground">Total Amount</span>
                      <span className="font-semibold num">
                        {fmtMoney(item.serviceCost || 0)}
                      </span>
                    </div>
                  )}

                  {item.photos && item.photos.some((p) => p.startsWith("http")) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {item.photos
                        .filter((p) => p.startsWith("http"))
                        .map((url, pIdx) => (
                          <a
                            key={pIdx}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="size-16 rounded-md border border-border overflow-hidden bg-muted"
                          >
                            <img src={url} alt="" className="size-full object-cover" />
                          </a>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
