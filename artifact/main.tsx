import { createRoot } from "react-dom/client";

import { Credits } from "@/components/credits";
import { GridGame } from "@/components/game";

createRoot(document.querySelector("#app")!).render(
  <>
    <GridGame />
    <footer className="mx-auto w-full max-w-[720px] px-4 pt-6 pb-8 text-sm sm:pt-0">
      <Credits />
    </footer>
  </>,
);
