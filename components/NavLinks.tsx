"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; en: string };

export default function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) && !(href === "/tasks" && path === "/tasks/new"));
  return (
    <nav className="flex justify-center gap-1 overflow-x-auto">
      {items.map((l) => (
        <Link key={l.href} href={l.href}
          className={`relative whitespace-nowrap px-4 py-2.5 text-center text-sm transition ${
            active(l.href) ? "text-cyan-300" : "text-stone-600 hover:text-stone-900"}`}>
          <span className="block font-medium">{l.label}</span>
          <span className="block text-[11px] text-stone-400">({l.en})</span>
          {active(l.href) && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />}
        </Link>
      ))}
    </nav>
  );
}
