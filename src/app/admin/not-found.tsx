import { NotFoundView } from "@/components/error-views";

export default function AdminNotFound() {
  return <NotFoundView homeHref="/admin" homeLabel="Back to dashboard" extra={{ href: "/admin/events", label: "All events" }} />;
}
