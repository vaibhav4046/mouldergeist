export default function HomePage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-4xl flex-col justify-between px-6 py-10"
    >
      <section aria-labelledby="app-title" className="space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-semibold tracking-widest uppercase text-[var(--pumpkin)]">
            Kiroween 2026 · Frankenstein
          </p>
          <h1
            id="app-title"
            className="text-4xl font-bold tracking-tight text-[var(--bone)]"
          >
            Mouldergeist
          </h1>
          <p className="max-w-2xl text-base text-[var(--lilac)]">
            Building-physics damp and mould risk estimator for homes across Britain.
          </p>
        </header>

        <div className="rounded-xl border border-[var(--kiro-purple)]/40 bg-[var(--crypt)] p-6">
          <p className="text-sm leading-relaxed text-[var(--bone)]">
            <strong>This is a model, not an inspection.</strong> Mouldergeist
            estimates mould risk from public weather and building data and the
            assumptions shown. It cannot see inside a home. It is information,
            not legal or professional advice. For help, contact Shelter,
            Citizens Advice or your council&apos;s environmental health team.
          </p>
        </div>
      </section>

      <footer className="border-t border-[var(--kiro-purple)]/20 pt-4 text-xs text-[var(--lilac)]/80">
        Engine, haunted map, Groq Qwen autoresearch orchestrator, and evidence
        pack scaffolded and ready for Phase 1 PRs.
      </footer>
    </main>
  );
}
