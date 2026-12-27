"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

const links = [
  { href: "/dashboard", label: "All tools" },
  { href: "/dashboard/listings", label: "My listings" },
  { href: "/dashboard/requests", label: "My requests" },
  { href: "/dashboard/incoming", label: "Incoming requests" },
];

export function DashboardNav() {
  const pathname = usePathname();
  const me = useQuery(api.users.current);

  return (
    <nav className="flex flex-wrap gap-2">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded-full px-4 py-2 text-sm ${
              active
                ? "bg-forest text-white"
                : "border border-line bg-paper-raised text-ink hover:border-forest"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
      {me?.role === "admin" ? (
        <Link
          href="/dashboard/admin"
          className={`rounded-full px-4 py-2 text-sm ${
            pathname === "/dashboard/admin"
              ? "bg-copper text-white"
              : "border border-line bg-paper-raised text-ink hover:border-copper"
          }`}
        >
          Admin
        </Link>
      ) : null}
    </nav>
  );
}
