import { createFileRoute } from "@tanstack/react-router";
import { StockAlertsPage } from "@/components/StockAlertsPage";

export const Route = createFileRoute("/branch/stock-alerts")({
  component: () => <StockAlertsPage mode="branch" />,
});
