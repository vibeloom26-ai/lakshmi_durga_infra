import { createFileRoute, redirect } from "@tanstack/react-router";

// Contact is now a section of the landing page; old links land there.
export const Route = createFileRoute("/contact")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "contact" });
  },
});
