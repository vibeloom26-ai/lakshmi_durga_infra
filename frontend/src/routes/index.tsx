import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";
import { pageHead } from "@/lib/platform/metadata";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Glass, Aluminium, Ceilings & Interiors in Vijayawada",
      "Lakshmi Durga Infrastructure delivers ACP cladding, glass and aluminium elevations, ceilings, partitions and interior works for commercial and residential spaces in Vijayawada.",
      { path: "/" },
    ),
  component: Page,
});
function Page() {
  return <HomePage />;
}
