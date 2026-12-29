import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { ServicesShowcase } from "@/components/site/services-showcase";
import { ContactCTA, PublicLayout } from "@/components/site/layout";
import { pageHead } from "@/lib/platform/metadata";
export const Route = createFileRoute("/services")({
  // A service detail page sets its own canonical link; only claim one for the list itself.
  head: ({ matches }) =>
    pageHead(
      "Interior Services",
      "Explore glazing, ceilings, interior finishes, partitions, and electrical work.",
      matches.some((match) => String(match.routeId) === "/services/$slug") ? {} : { path: "/services" },
    ),
  component: Page,
});
function Page() {
  const detail = useMatch({ from: "/services/$slug", shouldThrow: false });
  if (detail) return <Outlet />;
  return (
    <PublicLayout>
      <ServicesShowcase standalone />
      <ContactCTA />
    </PublicLayout>
  );
}
