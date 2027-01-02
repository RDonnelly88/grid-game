"use client";

import { Unplugged } from "@/components/portrait";
import { Go, MAIN, PageHead } from "@/components/ui";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className={MAIN}>
      <div className="mb-4">
        <Unplugged />
      </div>
      <PageHead title="Power cut" help="This page went off. Your scores didn’t." />
      <Go onClick={() => retry()}>Try again</Go>
    </main>
  );
}
