import Link from "next/link";
import { MoulderGeistLogo } from "@/components/MoulderGeistLogo";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[#120D1A] px-6 py-16 text-center text-[#F2E9D8]"
    >
      <div className="folio-card max-w-md space-y-5 rounded-xl p-8">
        <div className="flex justify-center">
          <MoulderGeistLogo size={52} />
        </div>
        <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#E87A2E] uppercase">
          Folio 404 · Uncharted Street
        </p>
        <h1 className="font-display text-2xl font-bold text-[#F2E9D8]">
          This atlas page does not exist
        </h1>
        <p className="font-book text-sm leading-relaxed text-[#DDD2BF]">
          Return to the MoulderGeist cover or launch the live UK satellite street
          atlas directly on Liverpool L15 3JA.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/radar"
            className="rounded-lg bg-[#D9641A] px-4 py-2 text-xs font-bold text-[#120D1A] transition hover:bg-[#E87A2E]"
          >
            Open Satellite Atlas
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-[#F2E9D8]/25 bg-[#120D1A]/85 px-4 py-2 text-xs font-semibold text-[#F2E9D8] transition hover:border-[#E87A2E]"
          >
            Back to Cover
          </Link>
        </div>
      </div>
    </main>
  );
}
