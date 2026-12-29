import { createFileRoute, Link } from "@tanstack/react-router";
import { Brand } from "@/components/kyc/brand";
import { SampleReader } from "@/components/kyc/sample-reader";
import { Button } from "@/components/ui/button";

const TITLE = "KYCFlow AI | Demo bank onboarding";
const DESCRIPTION = "Read a fictional identity document, submit a demo application and follow a person's review.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8">
      <header className="flex h-20 items-center justify-between gap-3">
        <Brand />
        <Button asChild variant="outline">
          <Link to="/applications">My applications</Link>
        </Button>
      </header>
      <main className="pb-14 pt-8 sm:pt-12">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">Documents read in seconds. Decisions made by people.</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">A customer onboarding demo for Northmere Bank, a fictional bank. Pick a sample document and watch it being read.</p>
        <Button asChild size="lg" className="mt-6">
          <Link to="/applications/new">Start an application</Link>
        </Button>
        <div className="mt-10">
          <SampleReader />
        </div>
      </main>
      <footer className="border-t py-6 text-sm text-muted-foreground">
        Use fictional samples only. Reading text doesn't show whether a document is genuine, and this is not a regulatory identity or anti-money-laundering check.
      </footer>
    </div>
  );
}
