import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, PackageX, Plus, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Stat } from "@/components/DashboardLayout";
import { fmtMoney, useStore } from "@/lib/store";

export function StockAlertsPage({ mode }: { mode: "admin" | "branch" }) {
  const { session, branches, products, updateProduct } = useStore();
  const isAdmin = mode === "admin";
  const [branchFilter, setBranchFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const scopedProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.type === "Service") return false;
      if (!isAdmin && p.branchId !== session?.branchId) return false;
      if (isAdmin && branchFilter !== "all" && p.branchId !== branchFilter) return false;
      return true;
    });
  }, [products, isAdmin, session?.branchId, branchFilter]);

  const outOfStock = useMemo(
    () => scopedProducts.filter((p) => p.stock <= 0),
    [scopedProducts],
  );

  const lowStock = useMemo(
    () =>
      scopedProducts.filter((p) => {
        const threshold = p.lowStockAlert ?? 5;
        return p.stock > 0 && p.stock <= threshold;
      }),
    [scopedProducts],
  );

  const quickRestock = async (id: string, currentStock: number, delta: number) => {
    setUpdatingId(id);
    try {
      await updateProduct(id, { stock: Math.max(0, currentStock + delta) });
      toast.success(`Stock updated (+${delta})`);
    } catch (e: any) {
      toast.error(e.message || "Failed to update stock");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title="Stock Alerts"
        description="Products that are out of stock or below their reorder threshold."
        actions={
          <Link
            to={isAdmin ? "/admin/products" : "/branch/products"}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm hover:bg-accent transition"
          >
            All Products <ArrowUpRight className="size-4" />
          </Link>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Total Alerts" value={String(outOfStock.length + lowStock.length)} />
        <Stat label="Out of Stock" value={String(outOfStock.length)} hint="Restock now" />
        <Stat label="Low Stock" value={String(lowStock.length)} hint="Reorder soon" />
      </div>

      {isAdmin && (
        <div className="mb-6">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-md border border-border bg-card px-3 py-2 text-sm"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-8">
        {/* Out of Stock */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <PackageX className="size-4 text-rose-600" />
            <h2 className="font-display text-xl">Out of Stock ({outOfStock.length})</h2>
          </div>
          {outOfStock.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              No out-of-stock products.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {outOfStock.map((p) => {
                const branch = branches.find((b) => b.id === p.branchId);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-card p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm">{p.name}</div>
                        <span className="shrink-0 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 px-2 py-0.5 text-[10px] font-semibold">
                          0 left
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {p.brand ? `${p.brand} · ` : ""}
                        SKU {p.sku}
                        {isAdmin && branch ? ` · ${branch.name}` : ""}
                      </div>
                      <div className="mt-1 text-xs font-medium num">{fmtMoney(p.price)}</div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <button
                        type="button"
                        disabled={updatingId === p.id}
                        onClick={() => quickRestock(p.id, p.stock, 5)}
                        className="inline-flex items-center gap-1 rounded-md bg-ink text-paper px-2.5 py-1 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        <Plus className="size-3" /> +5 Stock
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === p.id}
                        onClick={() => quickRestock(p.id, p.stock, 1)}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent disabled:opacity-50"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Low Stock */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600" />
            <h2 className="font-display text-xl">Low Stock ({lowStock.length})</h2>
          </div>
          {lowStock.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              No low-stock products.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lowStock.map((p) => {
                const branch = branches.find((b) => b.id === p.branchId);
                const threshold = p.lowStockAlert ?? 5;
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-card p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm">{p.name}</div>
                        <span className="shrink-0 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[10px] font-semibold">
                          {p.stock} / {threshold}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {p.brand ? `${p.brand} · ` : ""}
                        SKU {p.sku}
                        {isAdmin && branch ? ` · ${branch.name}` : ""}
                      </div>
                      <div className="mt-1 text-xs font-medium num">{fmtMoney(p.price)}</div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <button
                        type="button"
                        disabled={updatingId === p.id}
                        onClick={() => quickRestock(p.id, p.stock, 5)}
                        className="inline-flex items-center gap-1 rounded-md bg-ink text-paper px-2.5 py-1 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        <Plus className="size-3" /> +5 Stock
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === p.id}
                        onClick={() => quickRestock(p.id, p.stock, 1)}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent disabled:opacity-50"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
