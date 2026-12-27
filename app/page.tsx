import { PublicBoard, PublicBoardFallback } from "@/components/public-board";
import { getConvexUrl } from "@/lib/env";

export default function HomePage() {
  const convexConfigured = Boolean(getConvexUrl());

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <section className="mb-10 max-w-2xl">
        <p className="text-sm uppercase tracking-[0.18em] text-copper">
          Neighborhood lending
        </p>
        <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
          LendLoop
        </h1>
        <p className="mt-4 text-lg text-ink-soft">
          Borrow what you need. Lend what you don&apos;t.
        </p>
        <p className="mt-3 max-w-xl text-ink-soft">
          See which tools neighbors are sharing right now. Names and categories
          stay public. Owner details stay private until you sign in.
        </p>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="font-serif text-2xl">Available tools</h2>
          <p className="text-sm text-ink-soft">Name and category only</p>
        </div>
        {convexConfigured ? <PublicBoard /> : <PublicBoardFallback />}
      </section>
    </main>
  );
}
