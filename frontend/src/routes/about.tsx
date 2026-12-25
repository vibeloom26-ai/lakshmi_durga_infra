import { createFileRoute, redirect } from "@tanstack/react-router";

// About is now a section of the landing page; old links land there.
export const Route = createFileRoute("/about")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "about" });
  },
});
