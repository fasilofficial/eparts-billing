import { createFileRoute } from "@tanstack/react-router";
import { CustomersPage } from "@/components/CustomersPage";

export const Route = createFileRoute("/branch/customers")({
  validateSearch: (search: Record<string, unknown>): { q?: string; customerId?: string } => ({
    q: typeof search.q === "string" ? search.q : undefined,
    customerId: typeof search.customerId === "string" ? search.customerId : undefined,
  }),
  component: () => <CustomersPage mode="branch" />,
});
