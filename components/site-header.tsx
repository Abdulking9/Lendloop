"use client";

import Link from "next/link";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";

type SiteHeaderProps = {
  authConfigured: boolean;
};

function AuthControls() {
  const { isSignedIn } = useAuth();

  if (isSignedIn) {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-full bg-forest px-4 py-2 text-sm font-medium text-white hover:bg-forest-dark"
        >
          Dashboard
        </Link>
        <UserButton />
      </div>
    );
  }

  return (
    <SignInButton mode="modal">
      <button className="rounded-full bg-forest px-4 py-2 text-sm font-medium text-white hover:bg-forest-dark">
        Sign in to lend or borrow
      </button>
    </SignInButton>
  );
}

export function SiteHeader({ authConfigured }: SiteHeaderProps) {
  return (
    <header className="border-b border-line bg-paper-raised/90">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-serif text-2xl tracking-tight">LendLoop</span>
          <span className="hidden text-sm text-ink-soft sm:inline">
            Neighborhood tool library
          </span>
        </Link>
        {authConfigured ? (
          <AuthControls />
        ) : (
          <button
            className="cursor-not-allowed rounded-full bg-forest/50 px-4 py-2 text-sm font-medium text-white"
            disabled
          >
            Sign in to lend or borrow
          </button>
        )}
      </div>
    </header>
  );
}
