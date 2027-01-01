"use client";

import { Go, MAIN, PageHead } from "@/components/ui";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className={MAIN}>
      <PageHead title="Power cut" help="This page went off. Your scores didn’t." />
      <Go onClick={() => retry()}>Try again</Go>
    </main>
  );
}
