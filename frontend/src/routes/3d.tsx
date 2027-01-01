import { createFileRoute } from "@tanstack/react-router";
import { ThreeWalkthroughPage } from "@/components/site/three-walkthrough";
import { pageHead } from "@/lib/platform/metadata";

export const Route = createFileRoute("/3d")({
  head: () => pageHead("3D Walkthrough", "Explore the luxury home walkthrough in 3D."),
  component: ThreeWalkthroughPage,
});
