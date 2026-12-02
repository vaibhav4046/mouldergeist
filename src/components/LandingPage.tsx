"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Buildings,
  Compass,
  DropHalfBottom,
  GraduationCap,
  HouseLine,
  Lightning,
  SpeakerHigh,
  StopCircle,
  ThermometerCold,
  UsersThree,
  Waves,
} from "@phosphor-icons/react";
import { HeroThreeScene } from "./HeroThreeScene";
import { MoulderGeistLogo } from "./MoulderGeistLogo";
import {
  CompassRoseSvg,
  FrankieWoodcut,
  StorybookPumpkin,
} from "./FrankensteinArt";
import { DeweyDoodle } from "./DeweyDoodle";
import {
  type SpeechController,
  speakWithLipSync,
  stopAllSpeech,
} from "@/lib/speech-sync";

const QUICK_POSTCODES = [
  { code: "L15 3JA", city: "Liverpool" },
  { code: "M14 6PR", city: "Manchester" },
  { code: "E1 4AA", city: "London" },
  { code: "CF24 4AJ", city: "Cardiff" },
  { code: "EH1 1YZ", city: "Edinburgh" },
];

const INTRO_SCRIPT =
  "Hey! Think of a cold wall like a fridge-cold bottle in a warm kitchen — water droplets stick to it first. Type any postcode and we'll walk your 3D street together.";

export function LandingPage() {
  const router = useRouter();
  const [postcode, setPostcode] = useState("L15 3JA");
  const [speaking, setSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [miniTemp, setMiniTemp] = useState(19);
  const speechCtrlRef = useRef<SpeechController | null>(null);
  const speakAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleStopDewey();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      speakAbortRef.current?.abort();
      stopAllSpeech();
    };
  }, []);

  function launchRadar(targetPostcode?: string) {
    handleStopDewey();
    const clean = (targetPostcode ?? postcode).trim() || "L15 3JA";
    router.push(`/radar?postcode=${encodeURIComponent(clean)}`);
  }

  function handleStopDewey() {
    speakAbortRef.current?.abort();
    speakAbortRef.current = null;
    speechCtrlRef.current?.stop();
    speechCtrlRef.current = null;
    stopAllSpeech();
    setSpeaking(false);
    setSpeechLevel(0);
  }

  async function handleHearDewey() {
    if (speaking) {
      handleStopDewey();
      return;
    }

    const ac = new AbortController();
    speakAbortRef.current = ac;

    speechCtrlRef.current = await speakWithLipSync(
      INTRO_SCRIPT,
      {
        onLevel: (lvl) => setSpeechLevel(lvl),
        onStart: () => setSpeaking(true),
        onEnd: () => {
          setSpeaking(false);
          setSpeechLevel(0);
        },
      },
      { role: "tenant", signal: ac.signal },
    );
  }

  const previewSurfaceRh = Math.min(
    99,
    Math.round(72 + Math.max(0, 20 - miniTemp) * 3.8),
  );
  const previewHighRisk = previewSurfaceRh >= 80;

  return (
    <div className="relative min-h-screen bg-[#0F0B16] text-[#F4EBDC] selection:bg-[#E86F1F]/35">
      <div className="grain-overlay fixed inset-0 z-50" aria-hidden="true" />

      {/* Restrained Folio Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#D8C8B0]/20 bg-[#0F0B16]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <MoulderGeistLogo size={36} />
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-[#F4EBDC]">
                MoulderGeist
              </span>
              <span className="block text-[11px] text-[#C9BEA8]">
                A Living Street Atlas of Home Damp
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/radar?skipTour=1"
              className="hidden text-xs font-medium text-[#C9BEA8] underline-offset-4 transition hover:text-[#F4EBDC] hover:underline sm:inline-flex"
            >
              Skip Story
            </Link>
            <Link
              href="/radar"
              data-testid="nav-open-radar"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E86F1F]/70 bg-[#E86F1F] px-4 py-2 text-xs font-bold text-[#0F0B16] transition hover:brightness-110"
            >
              <Compass size={16} weight="duotone" />
              Open 3D Street Atlas
            </Link>
          </nav>
        </div>
      </header>

      {/* Bookish Gothic 3D Hero */}
      <section className="relative overflow-hidden border-b border-[#D8C8B0]/20">
        <HeroThreeScene />

        <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_0.85fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <p className="font-display text-xs uppercase tracking-[0.22em] text-[#E86F1F]">
              Chapter I · The Cold Wall Mystery
            </p>

            <h1 className="font-display max-w-xl text-4xl font-bold tracking-tight text-[#F4EBDC] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.06]">
              Cold walls wake the mould.{" "}
              <span className="text-[#D3C6EE]">Walk your street in 3D.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#D8CEBE] sm:text-lg">
              Type any UK postcode to explore a stitched Victorian neighbourhood built from real
              home-energy certificates, weather, flood gauges, and clean-power records — plain
              enough for a child, detailed enough for engineers.
            </p>

            {/* Instant Postcode Launcher */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                launchRadar();
              }}
              className="folio-card flex flex-col gap-2.5 rounded-2xl p-2 sm:flex-row sm:items-center"
            >
              <label htmlFor="landing-postcode-input" className="sr-only">
                UK Postcode
              </label>
              <input
                id="landing-postcode-input"
                data-testid="landing-postcode-input"
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value.toUpperCase())}
                placeholder="Enter a UK postcode (e.g. L15 3JA)"
                className="font-mono-num w-full rounded-xl bg-[#0F0B16] px-4 py-3 text-sm font-semibold tracking-wider text-[#F4EBDC] placeholder:text-[#C9BEA8]/50 focus:outline-none"
              />
              <button
                type="submit"
                data-testid="landing-launch-btn"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#E86F1F] px-5 py-3 text-sm font-bold text-[#0F0B16] transition hover:brightness-110"
              >
                Open 3D Street
                <ArrowRight size={16} weight="bold" />
              </button>
            </form>

            {/* Simple text place links — no boxed pill soup */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#C9BEA8]">
              <span>Jump straight to:</span>
              {QUICK_POSTCODES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setPostcode(item.code);
                    launchRadar(item.code);
                  }}
                  className="border-b border-[#D8C8B0]/35 pb-0.5 font-medium text-[#F4EBDC] transition hover:border-[#E86F1F] hover:text-[#FFB35C]"
                >
                  {item.city} ({item.code})
                </button>
              ))}
            </div>
          </div>

          {/* Storybook Companion Folio (Frankie Woodcut + Lip-Syncing Dewey) */}
          <aside className="folio-card relative rounded-2xl p-6">
            <CompassRoseSvg className="pointer-events-none absolute top-3 right-3 h-12 w-12 opacity-60" />

            <div className="flex items-center gap-3 border-b border-[#D8C8B0]/18 pb-4">
              <FrankieWoodcut className="h-16 w-16 shrink-0" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#F4EBDC]">
                  Dewey &amp; Frankie&apos;s Field Guide
                </h2>
                <p className="text-xs text-[#C9BEA8]">
                  Tap play to hear how damp forms — press Stop or Esc anytime.
                </p>
              </div>
            </div>

            <div className="my-5 flex flex-col items-center gap-4 sm:flex-row">
              <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl border border-[#D8C8B0]/25 bg-[#0F0B16]">
                <DeweyDoodle
                  state={speaking ? "warn" : "calm"}
                  hauntScore={speaking ? 62 : 24}
                  surfaceRhPct={speaking ? 81 : 64}
                  speaking={speaking}
                  speechLevel={speechLevel}
                />
              </div>

              <div className="space-y-3">
                <p className="rounded-xl border border-[#D8C8B0]/18 bg-[#0F0B16]/85 p-3 text-xs leading-relaxed text-[#E9DFCE]">
                  &ldquo;{INTRO_SCRIPT}&rdquo;
                </p>

                <div className="flex items-center gap-1.5">
                  {[0.35, 0.7, 1, 0.8, 0.45, 0.9, 0.6].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 rounded-full bg-gradient-to-t from-[#7E5BEF] to-[#E86F1F] transition-all duration-75"
                      style={{
                        height: speaking
                          ? `${Math.max(8, Math.round(10 + speechLevel * 22 * mult))}px`
                          : "7px",
                        opacity: speaking ? 0.95 : 0.35,
                      }}
                    />
                  ))}
                  <span className="ml-2 text-[11px] text-[#C9BEA8]">
                    {speaking ? "Speaking aloud..." : "Ready when you are"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                data-testid="landing-hear-dewey-btn"
                onClick={handleHearDewey}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                  speaking
                    ? "border border-[#E05275]/60 bg-[#E05275]/20 text-[#FFD5DF] hover:bg-[#E05275]/35"
                    : "border border-[#7E5BEF]/55 bg-[#7E5BEF]/25 text-[#F4EBDC] hover:bg-[#7E5BEF]/40"
                }`}
              >
                {speaking ? (
                  <>
                    <StopCircle size={18} weight="fill" />
                    Stop Voice
                  </>
                ) : (
                  <>
                    <SpeakerHigh size={18} weight="duotone" />
                    Hear Dewey Explain
                  </>
                )}
              </button>
              <Link
                href="/radar"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8C8B0]/30 bg-[#0F0B16]/75 px-4 py-2.5 text-sm font-semibold text-[#F4EBDC] transition hover:border-[#E86F1F]"
              >
                Guided Walk
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* 5-Year-Old-Simple Illustrated Storyboard: How Damp & Mould Happen */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#D8C8B0]/18 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-display text-xs uppercase tracking-[0.2em] text-[#E86F1F]">
              Chapter II · The Kitchen-Bottle Rule
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F4EBDC] sm:text-3xl">
              How damp forms — explained so anyone aged 5 to 95 gets it
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#C9BEA8]">
            <StorybookPumpkin className="h-9 w-9 shrink-0" />
            <span>Slide the room warmth below to watch a cold wall react.</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.45fr_0.95fr] lg:items-stretch">
          {/* 3 Storybook Steps */}
          <div className="folio-card grid gap-6 rounded-2xl p-6 sm:grid-cols-3">
            <div className="space-y-2.5">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#7E5BEF]/45 bg-[#7E5BEF]/15 text-[#D3C6EE]">
                <ThermometerCold size={24} weight="duotone" />
              </div>
              <h3 className="font-display text-base font-bold text-[#F4EBDC]">
                1. Cold Brick Wall
              </h3>
              <p className="text-xs leading-relaxed text-[#C9BEA8]">
                Older uninsulated brick walls lose heat fast in winter — just like taking a cold
                bottle out of the fridge.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E86F1F]/45 bg-[#E86F1F]/15 text-[#FFB35C]">
                <DropHalfBottom size={24} weight="duotone" />
              </div>
              <h3 className="font-display text-base font-bold text-[#F4EBDC]">
                2. Hidden Air Drops
              </h3>
              <p className="text-xs leading-relaxed text-[#C9BEA8]">
                Breathing, kettles, and warm air hold invisible water. When that air touches cold
                brick, water turns into liquid droplets.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#7EB66A]/45 bg-[#7EB66A]/15 text-[#B8E6A6]">
                <HouseLine size={24} weight="duotone" />
              </div>
              <h3 className="font-display text-base font-bold text-[#F4EBDC]">
                3. Fix the Wall &amp; Air
              </h3>
              <p className="text-xs leading-relaxed text-[#C9BEA8]">
                Keeping rooms gently warm, insulating cold walls, or venting damp steam dries the
                corner before spores wake up.
              </p>
            </div>
          </div>

          {/* Interactive Live Thermometer Experiment */}
          <div className="folio-card flex flex-col justify-between rounded-2xl p-6">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#C9BEA8]">Try changing indoor warmth:</span>
                <span className="font-mono-num text-sm font-bold text-[#F4EBDC]">
                  {miniTemp}°C
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={22}
                value={miniTemp}
                onChange={(e) => setMiniTemp(Number(e.target.value))}
                aria-label="Try room warmth slider"
                className="mt-3 w-full accent-[#E86F1F]"
              />
              <div className="mt-2 flex justify-between text-[11px] text-[#C9BEA8]">
                <span>12°C (Heating off)</span>
                <span>20°C (Cozy room)</span>
              </div>
            </div>

            <div
              className={`mt-5 rounded-xl border p-4 transition ${
                previewHighRisk
                  ? "border-[#E05275]/55 bg-[#E05275]/12"
                  : "border-[#7EB66A]/45 bg-[#7EB66A]/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F4EBDC]">
                  Wall Corner Humidity
                </span>
                <span
                  className={`font-mono-num text-base font-bold ${
                    previewHighRisk ? "text-[#FF98B0]" : "text-[#B8E6A6]"
                  }`}
                >
                  {previewSurfaceRh}%
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#D8CEBE]">
                {previewHighRisk
                  ? "Droplets pool on uninsulated corners above 80% — warm walls or insulation break the damp cycle."
                  : "Dry enough for a sleepy wall! Dropping below 18°C spikes moisture without anyone changing habits."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Universal Book Chapters: Built for Everyone (Homeowners, Renters, Councils, Schools) */}
      <section className="border-t border-[#D8C8B0]/18 bg-[#120D1B]/80 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 max-w-2xl">
            <p className="font-display text-xs uppercase tracking-[0.2em] text-[#D3C6EE]">
              Chapter III · One Living Atlas for Every Reader
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F4EBDC] sm:text-3xl">
              Not just for renters — built for every home, street, and classroom
            </h2>
          </div>

          <div className="divide-y divide-[#D8C8B0]/18 border-y border-[#D8C8B0]/18">
            <Link
              href="/radar?role=tenant"
              data-testid="persona-card-tenant"
              className="group grid gap-4 py-6 transition hover:bg-[#1A1328]/60 sm:grid-cols-[220px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <UsersThree size={22} weight="duotone" className="text-[#7EB66A]" />
                <span className="font-display text-lg font-bold text-[#F4EBDC]">
                  Families &amp; Tenants
                </span>
              </div>
              <p className="text-sm text-[#C9BEA8]">
                Understand why bedrooms go damp when walls stay icy — and print plain repair
                letters with working-day legal deadlines if renting.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E86F1F] group-hover:translate-x-1 transition">
                Check home
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>

            <Link
              href="/radar?role=landlord"
              data-testid="persona-card-landlord"
              className="group grid gap-4 py-6 transition hover:bg-[#1A1328]/60 sm:grid-cols-[220px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <Buildings size={22} weight="duotone" className="text-[#E86F1F]" />
                <span className="font-display text-lg font-bold text-[#F4EBDC]">
                  Homeowners &amp; Landlords
                </span>
              </div>
              <p className="text-sm text-[#C9BEA8]">
                Test real upgrades before spending a penny — loft wool, cavity fill, or extractor
                fans — ordered by damp drop per £1,000.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E86F1F] group-hover:translate-x-1 transition">
                Plan fixes
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>

            <Link
              href="/radar?role=council"
              data-testid="persona-card-council"
              className="group grid gap-4 py-6 transition hover:bg-[#1A1328]/60 sm:grid-cols-[220px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <GraduationCap size={22} weight="duotone" className="text-[#D3C6EE]" />
                <span className="font-display text-lg font-bold text-[#F4EBDC]">
                  Councils &amp; Students
                </span>
              </div>
              <p className="text-sm text-[#C9BEA8]">
                Study live weather, England &amp; Wales street building ages, river flood stations,
                and National Grid electricity across 3D streets and Geo Maps.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E86F1F] group-hover:translate-x-1 transition">
                Open atlas
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>
          </div>

          {/* Open Data Transparency Note */}
          <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-[#C9BEA8]">
            <span className="inline-flex items-center gap-2">
              <BookOpenText size={16} weight="duotone" className="text-[#E86F1F]" />
              27M+ England &amp; Wales EPC records (streamed on demand)
            </span>
            <span className="inline-flex items-center gap-2">
              <Waves size={16} weight="duotone" className="text-[#7EB66A]" />
              3,000+ Environment Agency river &amp; flood stations
            </span>
            <span className="inline-flex items-center gap-2">
              <Lightning size={16} weight="duotone" className="text-[#D3C6EE]" />
              Open-Meteo soil &amp; National Grid clean power live
            </span>
          </div>
        </div>
      </section>

      {/* Bookish Non-Diagnostic Disclaimer Footer */}
      <footer className="border-t border-[#D8C8B0]/18 bg-[#0B0811] px-4 py-8 text-center text-xs text-[#C9BEA8] sm:px-6">
        <p className="mx-auto max-w-3xl leading-relaxed">
          This is a model, not an inspection. MoulderGeist estimates condensation and mould risk from
          public England and Wales EPC data, Environment Agency gauges, and live weather forecasts.
          Always verify physical damp on site with a qualified surveyor. For help, contact Shelter,
          Citizens Advice, or your local council&apos;s environmental health team.
        </p>
      </footer>
    </div>
  );
}
