import { createRoot } from "react-dom/client";

import { Credits } from "@/components/credits";
import { GridGame } from "@/components/game";
import { Providers } from "@/components/providers";

createRoot(document.querySelector("#app")!).render(
  <Providers>
    <GridGame />
    <footer className="mx-auto w-full max-w-[720px] px-4 pt-6 pb-8 text-sm sm:pt-0">
      <Credits />
    </footer>
  </Providers>,
);
