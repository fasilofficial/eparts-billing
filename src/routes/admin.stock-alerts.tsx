import { createFileRoute } from "@tanstack/react-router";
import { StockAlertsPage } from "@/components/StockAlertsPage";

export const Route = createFileRoute("/admin/stock-alerts")({
  component: () => <StockAlertsPage mode="admin" />,
});
