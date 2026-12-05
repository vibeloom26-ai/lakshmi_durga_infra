import { createFileRoute } from "@tanstack/react-router";
import { StudioPage } from "@/components/site/studio";
import { pageHead } from "@/lib/platform/metadata";
export const Route = createFileRoute("/design-studio")({
  head: () => pageHead("3D Design Studio", "Explore an interactive interior room concept."),
  component: Page,
});
function Page() {
  return <StudioPage />;
}
