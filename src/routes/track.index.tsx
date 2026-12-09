import { createFileRoute } from "@tanstack/react-router";
import { PublicTrackingView } from "@/components/PublicTrackingView";

export const Route = createFileRoute("/track/")({
  component: () => <PublicTrackingView />,
});
