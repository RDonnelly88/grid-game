import Link from "next/link";

import { GO, MAIN, PageHead } from "@/components/ui";

export default function NotFound() {
  return (
    <main className={MAIN}>
      <PageHead title="Not a breath" help="There’s nothing at this address." />
      <Link href="/" className={GO}>
        Back to the start
      </Link>
    </main>
  );
}
