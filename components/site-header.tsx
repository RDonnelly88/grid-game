"use client";

import { motion } from "motion/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";
import { SLIDE } from "@/lib/motion";
import { NAME } from "@/lib/site";

const PAGES: { href: Route; name: string }[] = [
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
            <rect width="32" height="32" rx="7" fill="#0a7480" />
            <g transform="rotate(12 16 16) translate(1.1 1) scale(.93)">
              <path
                d="M5.6 12.2L13.4 4.1Q16 1.6 18.6 4.1L26.4 12.2V26Q26.4 29.2 23.2 29.2H8.8Q5.6 29.2 5.6 26Z"
                fill="#ffcb2e"
              />
              <circle cx="16" cy="7.3" r="1.9" fill="#0a7480" />
              <path
                d="M17.6 11.2L10.6 19.8H15.6L14.4 26L21.4 17.4H16.4Z"
                fill="#0a7480"
                stroke="#0a7480"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>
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
                "relative flex min-h-14 items-center border-y-4 border-transparent px-3 font-semibold",
                path !== href && "hover:border-b-white/40",
              )}
            >
              {name}
              {/* One line for them all, so it slides from page to page */}
              {path === href && (
                <motion.span
                  layoutId="here"
                  aria-hidden
                  className="absolute inset-x-0 -bottom-1 h-1 bg-sun"
                  transition={SLIDE}
                />
              )}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
