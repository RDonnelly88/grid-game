"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";
import { NAME } from "@/lib/site";

const PAGES = [
  { href: "/", name: "Play" },
  { href: "/about", name: "About" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="bg-bar">
      <div className="mx-auto flex max-w-[1080px] items-center px-4">
        <Link
          href="/"
          className="display mr-auto flex min-h-14 items-center gap-2.5 text-xl whitespace-nowrap"
        >
          <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
            <rect width="32" height="32" rx="7" fill="#ffcb2e" />
            <path d="M15.1 13H16.9L17.8 32H14.2Z" fill="#0b2f35" />
            {[20, 140, 260].map((turn) => (
              <path
                key={turn}
                d="M16 13L14.4 10.4L15.5 2.4H16.5L17.6 10.4Z"
                fill="#0b2f35"
                transform={`rotate(${turn} 16 13)`}
              />
            ))}
            <circle cx="16" cy="13" r="2.6" fill="#d63a1a" />
          </svg>
          {NAME}
        </Link>
        <nav aria-label="Pages" className="-mr-3 flex gap-1">
          {PAGES.map(({ href, name }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={cn(
                "flex min-h-14 items-center border-b-4 px-3 pt-1 font-semibold",
                path === href ? "border-sun" : "border-transparent hover:border-white/40",
              )}
            >
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
