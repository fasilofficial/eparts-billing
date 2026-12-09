import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { DashboardLayout, type NavItem } from "@/components/DashboardLayout";
import {
  LayoutDashboard,
  UserCog,
  Package,
  Boxes,
  ReceiptText,
  BarChart3,
  Users,
  Wrench,
  Truck,
  ShoppingCart,
  WalletCards,
  RotateCcw,
  Landmark,
  ArrowLeftRight,
  AlertTriangle,
} from "lucide-react";
import { useStore } from "@/lib/store";

const baseItems: NavItem[] = [
  { to: "/branch", label: "Overview", icon: LayoutDashboard },
  { to: "/branch/customers", label: "Customers", icon: Users },
  { to: "/branch/suppliers", label: "Suppliers", icon: Truck },
  { to: "/branch/repairs", label: "Repairs", icon: Wrench },
  { to: "/branch/staff", label: "Staff & Workload", icon: UserCog },
  { to: "/branch/purchases", label: "Purchases", icon: ShoppingCart },
  { to: "/branch/purchase-returns", label: "Purchase Returns", icon: RotateCcw },
  { to: "/branch/expenses", label: "Expenses", icon: WalletCards },
  { to: "/branch/products", label: "Products", icon: Package },
  { to: "/branch/inventory", label: "Inventory", icon: Boxes },
  { to: "/branch/stock-alerts", label: "Stock Alerts", icon: AlertTriangle },
  { to: "/branch/billing", label: "New bill", icon: ReceiptText },
  { to: "/branch/sale-returns", label: "Sale Returns", icon: RotateCcw },
  { to: "/branch/payment-accounts", label: "Payment Accounts", icon: Landmark },
  { to: "/branch/account-transfers", label: "Transfers", icon: ArrowLeftRight },
  { to: "/branch/reports", label: "Bills & Reports", icon: BarChart3 },
];

export const Route = createFileRoute("/branch")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("billing-session-v2");
      if (!raw) throw redirect({ to: "/login" });
      const s = JSON.parse(raw);
      if (s.role !== "branch") throw redirect({ to: "/admin" });
    } catch (e) {
      if (e && typeof e === "object" && "to" in (e as object)) throw e;
      throw redirect({ to: "/login" });
    }
  },
  component: BranchLayout,
});

function BranchLayout() {
  const { session, branches, products } = useStore();
  const branch = branches.find((b) => b.id === session?.branchId);
  const alertCount = products.filter(
    (p) =>
      p.branchId === session?.branchId &&
      p.type !== "Service" &&
      p.stock <= (p.lowStockAlert ?? 5),
  ).length;
  const items = baseItems.map((it) =>
    it.to === "/branch/stock-alerts" ? { ...it, badge: alertCount } : it,
  );
  return (
    <DashboardLayout items={items} workspaceLabel="Branch" workspaceName={branch?.name ?? "Branch"}>
      <Outlet />
    </DashboardLayout>
  );
}
