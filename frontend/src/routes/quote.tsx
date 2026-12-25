import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, PublicLayout } from "@/components/site/layout";
import { QuoteWizard } from "@/components/site/quote-wizard";
import { pageHead } from "@/lib/platform/metadata";

export const Route = createFileRoute("/quote")({
  head: () =>
    pageHead(
      "Get a Quote",
      "Tell us about your property, the services you need and the area, and send your enquiry on WhatsApp.",
      { path: "/quote" },
    ),
  component: Page,
});

function Page() {
  return (
    <PublicLayout>
      <PageHeader
        title="Get a quote."
        kicker="Quote"
        description="Four quick questions. Your answers open WhatsApp as one message, ready for you to send."
      />
      <section className="section quote-section">
        <QuoteWizard />
      </section>
    </PublicLayout>
  );
}
