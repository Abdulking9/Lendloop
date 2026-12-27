import { missingSetupKeys } from "@/lib/env";

export function SetupBanner() {
  const missing = missingSetupKeys().filter(
    (key) => key !== "CLERK_SECRET_KEY" || process.env.CLERK_SECRET_KEY === undefined,
  );

  if (missing.length === 0) {
    return null;
  }

  return (
    <div className="border-b border-copper/30 bg-[#f8e6d8] px-4 py-3 text-sm text-ink">
      <p className="font-medium">Local setup is incomplete.</p>
      <p className="mt-1 text-ink-soft">
        Copy <code>.env.example</code> to <code>.env.local</code> and add your
        Clerk and Convex keys. Missing: {missing.join(", ")}. The public board
        stays available, and authenticated actions stay disabled until setup is
        finished.
      </p>
    </div>
  );
}
