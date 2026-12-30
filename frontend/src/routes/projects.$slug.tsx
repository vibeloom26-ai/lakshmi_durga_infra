import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProjectDetailPage } from "@/components/site/projects-page";
import { metaDescription } from "@/lib/platform/seo-text";
import { findProject, projectPhoto } from "@/lib/platform/projects";
import { pageHead } from "@/lib/platform/metadata";

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = findProject(params.slug);
    if (!project) throw notFound();
    return project;
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(loaderData.name, metaDescription(loaderData), {
          path: `/projects/${loaderData.slug}`,
          image: projectPhoto(loaderData),
        })
      : {},
  component: Page,
});

function Page() {
  return <ProjectDetailPage project={Route.useLoaderData()} />;
}
