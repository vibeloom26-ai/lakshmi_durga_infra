import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage } from "@/components/site/projects-page";
import { pageHead } from "@/lib/platform/metadata";

export const Route = createFileRoute("/projects/")({
  head: () =>
    pageHead(
      "Our Work",
      "Completed elevation, glazing, ceiling and interior projects by Lakshmi Durga Infrastructure across Andhra Pradesh and Telangana.",
      { path: "/projects" },
    ),
  component: ProjectsPage,
});
