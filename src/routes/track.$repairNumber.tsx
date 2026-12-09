import { createFileRoute } from "@tanstack/react-router";
import { PublicTrackingView } from "@/components/PublicTrackingView";

export const Route = createFileRoute("/track/$repairNumber")({
  component: TrackRepairRoute,
});

function TrackRepairRoute() {
  const { repairNumber } = Route.useParams();
  return <PublicTrackingView initialNumber={repairNumber} />;
}
