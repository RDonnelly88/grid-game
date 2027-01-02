import Link from "next/link";

import { Becalmed } from "@/components/portrait";
import { GO, MAIN, PageHead } from "@/components/ui";

export default function NotFound() {
  return (
    <main className={MAIN}>
      <div className="mb-4">
        <Becalmed />
      </div>
      <PageHead title="Not a breath" help="There’s nothing at this address." />
      <Link href="/" className={GO}>
        Back to the start
      </Link>
    </main>
  );
}
