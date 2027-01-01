import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";
import { pageHead } from "@/lib/platform/metadata";
import { loadHomeContent } from "@/lib/platform/workspace";
export const Route = createFileRoute("/")({
  loader: loadHomeContent,
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.seoTitle ||
        "Glass, Aluminium, Ceilings & Interiors in Vijayawada",
      loaderData?.metaDescription ||
        "Lakshmi Durga Infrastructure delivers ACP cladding, glass and aluminium elevations, ceilings, partitions and interior works for commercial and residential spaces in Vijayawada.",
      { path: "/" },
    ),
  component: Page,
});
function Page() {
  return <HomePage content={Route.useLoaderData()} />;
}
