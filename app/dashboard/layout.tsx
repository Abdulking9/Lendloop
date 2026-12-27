"use client";

import { ReactNode } from "react";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";
import { SignInButton } from "@clerk/nextjs";
import { DashboardNav } from "@/components/dashboard-nav";
import { UserSync } from "@/components/user-sync";
import { getClerkPublishableKey, getConvexUrl } from "@/lib/env";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const configured = Boolean(getClerkPublishableKey() && getConvexUrl());

  if (!configured) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10">
        <h1 className="font-serif text-3xl">Dashboard</h1>
        <p className="mt-3 text-ink-soft">
          Configure Clerk and Convex to open the authenticated lending board.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <AuthLoading>
        <p className="text-ink-soft">Checking your session...</p>
      </AuthLoading>
      <Unauthenticated>
        <div className="rounded-2xl border border-line bg-paper-raised p-6">
          <h1 className="font-serif text-3xl">Sign in required</h1>
          <p className="mt-2 text-ink-soft">
            Lending, borrowing, and request management are available after you
            sign in.
          </p>
          <div className="mt-4">
            <SignInButton mode="modal">
              <button className="rounded-full bg-forest px-4 py-2 text-sm font-medium text-white">
                Sign in to lend or borrow
              </button>
            </SignInButton>
          </div>
        </div>
      </Unauthenticated>
      <Authenticated>
        <UserSync />
        <div className="mb-6 flex flex-col gap-4">
          <div>
            <h1 className="font-serif text-3xl">Lending board</h1>
            <p className="mt-1 text-ink-soft">
              List tools, request loans, and keep returns on track.
            </p>
          </div>
          <DashboardNav />
        </div>
        {children}
      </Authenticated>
    </main>
  );
}
