"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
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
import { ArchivistPortrait } from "./ArchivistPortrait";
import { CompassRoseSvg } from "./FrankensteinArt";
import {
  type SpeechController,
  speakWithLipSync,
  stopAllSpeech,
} from "@/lib/speech-sync";
import { assessVttRisk, saturationVapourPressurePa } from "@/lib/vtt-engine";

const QUICK_POSTCODES = [
  { code: "L15 3JA", city: "Liverpool" },
  { code: "M14 6PR", city: "Manchester" },
  { code: "E1 4AA", city: "London" },
  { code: "CF24 4AJ", city: "Cardiff" },
  { code: "EH1 1YZ", city: "Edinburgh" },
];

const INTRO_SCRIPT =
  "Welcome to MoulderGeist. Cold uninsulated brick draws moisture from ordinary indoor air long before anyone notices a leak. Enter any postcode and we'll inspect your real street together on the satellite atlas.";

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
      if (e.key === "Escape") handleStopVoice();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      speakAbortRef.current?.abort();
      stopAllSpeech();
    };
  }, []);

  function launchRadar(targetPostcode?: string) {
    handleStopVoice();
    const clean = (targetPostcode ?? postcode).trim() || "L15 3JA";
    router.push(`/radar?postcode=${encodeURIComponent(clean)}`);
  }

  function handleStopVoice() {
    speakAbortRef.current?.abort();
    speakAbortRef.current = null;
    speechCtrlRef.current?.stop();
    speechCtrlRef.current = null;
    stopAllSpeech();
    setSpeaking(false);
    setSpeechLevel(0);
  }

  async function handleHearArchivist() {
    if (speaking) {
      handleStopVoice();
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

  // Drive landing warmth dial with real ISO 13788 wall physics conserving absolute vapour load
  // anchored at 20°C, 48% indoor RH (so cooling a room raises RH and cold-corner condensation risk).
  const refVapourPa = 0.48 * saturationVapourPressurePa(20);
  const previewIndoorRh = Math.min(
    85,
    Math.max(40, Math.round((refVapourPa / saturationVapourPressurePa(miniTemp)) * 100)),
  );
  const previewVtt = assessVttRisk({
    wallDescription: "Solid brick, as built, no insulation (assumed)",
    indoor: { indoorTempC: miniTemp, indoorRhPct: previewIndoorRh },
    outdoorTempC: 7,
    outdoorRhPct: 84,
    hourlyForecast: [],
  });
  const previewSurfaceRh = Math.round(previewVtt.surfaceRhPct);
  const previewRhCrit = Math.round(previewVtt.rhCritPct);
  const previewHighRisk = previewSurfaceRh >= previewRhCrit;

  return (
    <div className="relative min-h-screen bg-[#120D1A] text-[#F2E9D8] selection:bg-[#D9641A]/35">
      <div className="grain-overlay fixed inset-0 z-50" aria-hidden="true" />

      {/* Clothbound Editorial Masthead */}
      <header className="sticky top-0 z-40 border-b border-[#F2E9D8]/16 bg-[#120D1A]/94 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <MoulderGeistLogo size={36} />
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-[#F2E9D8]">
                MoulderGeist
              </span>
              <span className="block font-book text-[11px] italic text-[#C9BEA8]">
                British Street Atlas of Damp &amp; Home Warmth
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-5">
            <a
              href="#how-damp-forms"
              className="hidden text-xs font-medium text-[#C9BEA8] transition hover:text-[#F2E9D8] md:inline-block"
            >
              How Damp Forms
            </a>
            <a
              href="#the-atlas"
              className="hidden text-xs font-medium text-[#C9BEA8] transition hover:text-[#F2E9D8] md:inline-block"
            >
              Who It Helps
            </a>
            <Link
              href="/radar"
              data-testid="nav-open-radar"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E87A2E]/80 bg-[#D9641A] px-4 py-2 text-xs font-bold text-[#120D1A] transition hover:bg-[#E87A2E]"
            >
              <Compass size={15} weight="duotone" />
              Open Satellite Atlas
            </Link>
          </nav>
        </div>
      </header>

      {/* Clothbound Gothic Cover Hero with Copperplate Etching & Live Atmosphere */}
      <section className="cloth-cover relative overflow-hidden border-b border-[#F2E9D8]/18">
        {/* Engraved Victorian Gothic Street backdrop clearly visible beneath transparent atmospheric embers */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-44"
          style={{ backgroundImage: "url('/art/gothic-street-plate.jpg')" }}
          aria-hidden="true"
        />
        <HeroThreeScene />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(18,13,26,0.90) 0%, rgba(18,13,26,0.58) 52%, rgba(18,13,26,0.84) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.22fr_0.78fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-xs tracking-[0.2em] text-[#E87A2E] uppercase">
              <span className="h-px w-8 bg-[#E87A2E]/70" aria-hidden="true" />
              <span className="font-editorial font-semibold">
                Nine Public UK Ledgers Stitched Into One 1818-Style Atlas
              </span>
            </div>

            <h1 className="font-display max-w-xl text-4xl font-bold tracking-tight text-[#F2E9D8] sm:text-5xl lg:text-[3.55rem] lg:leading-[1.04]">
              See why damp returns,{" "}
              <span className="font-normal italic text-[#BFB0E8]">
                and how to stop it.
              </span>
            </h1>

            <p className="font-book max-w-lg text-base leading-relaxed text-[#DDD2BF] sm:text-lg">
              Enter any UK postcode to inspect real satellite roads, trees, and
              rooftops enriched with live government energy records, weather,
              river flood gauges, and clean electricity, grounded in real
              building physics.
            </p>

            {/* Tactile Postcode Launcher: works both with JS and progressive GET without JS */}
            <form
              action="/radar"
              method="get"
              onSubmit={(e) => {
                e.preventDefault();
                launchRadar();
              }}
              className="folio-card flex flex-col gap-2 rounded-xl p-2 sm:flex-row sm:items-center"
            >
              <label htmlFor="landing-postcode-input" className="sr-only">
                UK Postcode
              </label>
              <input
                id="landing-postcode-input"
                name="postcode"
                data-testid="landing-postcode-input"
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value.toUpperCase())}
                placeholder="Enter a UK postcode (e.g. L15 3JA)"
                className="font-mono-num w-full rounded-lg bg-[#120D1A] px-4 py-3 text-sm font-semibold tracking-wider text-[#F2E9D8] placeholder:text-[#C9BEA8]/75 focus:outline-none"
              />
              <button
                type="submit"
                data-testid="landing-launch-btn"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#D9641A] px-5 py-3 text-sm font-bold text-[#120D1A] transition hover:bg-[#E87A2E]"
              >
                Explore Street
                <ArrowRight size={16} weight="bold" />
              </button>
            </form>

            {/* Clean Book-Index Postcode Links */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#C9BEA8]">
              <span className="font-book italic">Open immediately:</span>
              {QUICK_POSTCODES.map((item) => (
                <Link
                  key={item.code}
                  href={`/radar?postcode=${encodeURIComponent(item.code)}`}
                  onClick={() => handleStopVoice()}
                  className="border-b border-[#F2E9D8]/30 pb-0.5 font-medium text-[#F2E9D8] transition hover:border-[#E87A2E] hover:text-[#FFB37A]"
                >
                  {item.city} ({item.code})
                </Link>
              ))}
            </div>
          </div>

          {/* Museum-Grade Engraved Portrait of The Archivist + Live Voice Control */}
          <aside className="folio-card relative rounded-xl p-5">
            <CompassRoseSvg className="pointer-events-none absolute top-3 right-3 h-11 w-11 opacity-45" />

            <div className="grid grid-cols-[120px_1fr] items-center gap-4">
              <ArchivistPortrait
                variant="creature"
                state={speaking ? "warn" : "calm"}
                hauntScore={speaking ? 58 : 22}
                speaking={speaking}
                speechLevel={speechLevel}
                priority
              />

              <div className="space-y-2 pr-10 sm:pr-0">
                <p className="font-editorial text-xs font-semibold tracking-[0.18em] text-[#E87A2E] uppercase">
                  Spoken Field Guide
                </p>
                <h2 className="font-display text-xl font-bold text-[#F2E9D8]">
                  The Archivist
                </h2>
                <p className="font-book text-xs leading-relaxed text-[#D8CEBE]">
                  Ask by voice inside the satellite atlas to inspect cold walls,
                  test heating temperatures, or compare repair costs.
                </p>
              </div>
            </div>

            <blockquote className="font-book mt-4 border-l-2 border-[#D9641A]/70 pl-3 text-xs italic leading-relaxed text-[#E9DFCE]">
              &ldquo;{INTRO_SCRIPT}&rdquo;
            </blockquote>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                data-testid="landing-hear-archivist-btn"
                onClick={handleHearArchivist}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition ${
                  speaking
                    ? "border border-[#F08CA2]/65 bg-[#B83B56]/30 text-[#FFE0E8] hover:bg-[#B83B56]/45"
                    : "border border-[#6D4EC2]/65 bg-[#6D4EC2]/28 text-[#F2E9D8] hover:bg-[#6D4EC2]/45"
                }`}
              >
                {speaking ? (
                  <>
                    <StopCircle size={16} weight="fill" />
                    Stop Voice
                  </>
                ) : (
                  <>
                    <SpeakerHigh size={16} weight="duotone" />
                    Hear the Archivist
                  </>
                )}
              </button>
              <Link
                href="/radar?skipTour=1"
                className="inline-flex items-center justify-center rounded-lg border border-[#F2E9D8]/25 bg-[#120D1A]/80 px-4 py-2.5 text-xs font-semibold text-[#F2E9D8] transition hover:border-[#E87A2E]"
              >
                Skip to Atlas
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* OPEN CREAM VELLUM MANUSCRIPT SPREAD: Authentic Bookish Editorial Contrast */}
      <main id="main-content" className="vellum-page relative">
        {/* Spread I: Engraved Masonry Wall Plate + Live Room Warmth Experiment */}
        <section
          id="how-damp-forms"
          className="mx-auto max-w-6xl border-b border-[#191321]/16 px-4 py-16 sm:px-6 lg:py-20"
        >
          <div className="mb-10 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#A3430C] uppercase">
                Plate I · Anatomy of a Cold Wall
              </p>
              <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[#191321] sm:text-4xl">
                Why ordinary rooms grow damp in plain sight
              </h2>
            </div>
            <p className="font-book max-w-sm text-sm italic text-[#52475A]">
              Warm air holds invisible water. When it meets uninsulated winter
              brick, droplets condense on the corner before mould ever appears.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.95fr] lg:items-center">
            {/* Museum Engraved Cutaway Plate */}
            <figure className="vellum-plate overflow-hidden rounded-xl p-3">
              <div className="overflow-hidden rounded-lg border border-[#191321]/18">
                <img
                  src="/art/wall-section-plate.jpg"
                  alt="Copperplate architectural cutaway of cold brick wall meeting warm indoor air"
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full object-cover"
                />
              </div>
              <figcaption className="font-book mt-2.5 flex items-center justify-between gap-2 px-1 text-xs italic text-[#52475A]">
                <span>
                  Fig. 1: Uninsulated solid brick chilling an indoor corner.
                </span>
                <span className="font-mono-num not-italic text-[11px] text-[#6D4EC2]">
                  Solid Wall · ~2.1 W/m²K
                </span>
              </figcaption>
            </figure>

            {/* Calm 3-Step Ink Breakdown + Live Interactive Temperature Experiment */}
            <div className="space-y-6">
              <ol className="divide-y divide-[#191321]/14 border-y border-[#191321]/14">
                <li className="flex items-start gap-3.5 py-4">
                  <ThermometerCold
                    size={22}
                    weight="duotone"
                    className="mt-0.5 shrink-0 text-[#5B3E9E]"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#191321]">
                      Cold exterior brick drains heat
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52475A]">
                      Older solid-wall terraces cool quickly after dusk, leaving
                      interior corners much colder than the middle of the room.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5 py-4">
                  <DropHalfBottom
                    size={22}
                    weight="duotone"
                    className="mt-0.5 shrink-0 text-[#A3430C]"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#191321]">
                      Everyday indoor air condenses on cold corners
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52475A]">
                      Cooking, breathing, and showers leave normal moisture in
                      the air. Above 80% surface humidity on cold brick, liquid
                      film forms.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5 py-4">
                  <HouseLine
                    size={22}
                    weight="duotone"
                    className="mt-0.5 shrink-0 text-[#4A7C59]"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#191321]">
                      Targeted insulation and airflow break the cycle
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52475A]">
                      Our fix planner ranks real upgrades (loft wool, cavity
                      fill, trickle vents, and extractor fans) by damp drop per
                      £1,000 spent.
                    </p>
                  </div>
                </li>
              </ol>

              {/* Tactile Paper Warmth Dial */}
              <div className="vellum-plate rounded-xl p-5">
                <div className="flex items-center justify-between text-xs font-bold text-[#191321]">
                  <span>Test Indoor Warmth Live</span>
                  <span className="font-mono-num text-base text-[#A3430C]">
                    {miniTemp}°C
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={22}
                  value={miniTemp}
                  onChange={(e) => setMiniTemp(Number(e.target.value))}
                  aria-label="Test indoor room warmth slider"
                  className="mt-3 w-full accent-[#C85A17]"
                />
                <div className="mt-1.5 flex justify-between font-mono-num text-[11px] text-[#52475A]">
                  <span>12°C (Heating off)</span>
                  <span>22°C (Warm room)</span>
                </div>
                <p className="mt-1 font-mono-num text-[10.5px] text-[#52475A]">
                  ISO 13788 solid brick (U=2.1) · 7°C outside · {previewIndoorRh}% indoor RH · Corner{" "}
                  {previewVtt.surfaceTempC.toFixed(1)}°C
                </p>

                <div
                  className={`mt-4 flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
                    previewHighRisk
                      ? "border-[#B83B56]/45 bg-[#B83B56]/10 text-[#6F192D]"
                      : "border-[#4A7C59]/45 bg-[#4A7C59]/10 text-[#22472D]"
                  }`}
                >
                  <span className="font-semibold">
                    {previewHighRisk
                      ? `Cold corner crosses ${previewRhCrit}%: condensation risk climbs`
                      : "Surface stays dry. Lower heating spikes wall risk"}
                  </span>
                  <span className="font-mono-num ml-3 shrink-0 text-sm font-bold">
                    {previewSurfaceRh}% RH
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Spread II: The Frankenstein Stitch, Engraved Bride Scholar + Real UK Public Data */}
        <section className="mx-auto max-w-6xl border-b border-[#191321]/16 px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <figure className="vellum-plate overflow-hidden rounded-xl p-3">
              <div className="overflow-hidden rounded-lg border border-[#191321]/18">
                <img
                  src="/art/bride-scholar.jpg"
                  alt="Engraved Victorian scholar measuring moisture with a brass barometer and condenser flask"
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full object-cover"
                />
              </div>
              <figcaption className="font-book mt-2.5 px-1 text-xs italic text-[#52475A]">
                Plate II: Stitched from public British registers, weather
                forecasts, and river telemetry.
              </figcaption>
            </figure>

            <div className="space-y-6">
              <div>
                <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#5B3E9E] uppercase">
                  Plate II · The Living Stitch
                </p>
                <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[#191321] sm:text-4xl">
                  Nine live British subsystems bound into one street map
                </h2>
                <p className="font-book mt-3 text-base leading-relaxed text-[#52475A]">
                  Instead of guesswork or static charts, MoulderGeist stitches
                  live public datasets together in real time as you walk any
                  England &amp; Wales postcode, pairing EPC fabric and weather
                  with ONS deprivation deciles, NHS health boards, and live
                  outdoor air quality, and refuses to invent data where public
                  registers stop at the Scottish border.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="border-t border-[#191321]/20 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#191321]">
                    <HouseLine size={16} weight="duotone" className="text-[#A3430C]" />
                    30M+ Public Energy Certificates
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#52475A]">
                    Live GOV.UK MHCLG records deduplicated per home, showing wall
                    construction and flagging official assumed fields honestly.
                  </p>
                </div>

                <div className="border-t border-[#191321]/20 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#191321]">
                    <Waves size={16} weight="duotone" className="text-[#5B3E9E]" />
                    Flood Gauges, Air Quality &amp; IMD
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#52475A]">
                    Live Environment Agency river alerts, Open-Meteo soil
                    wetness and NO2/PM2.5 air quality, plus ONS deprivation
                    deciles and NHS Integrated Care Boards.
                  </p>
                </div>

                <div className="border-t border-[#191321]/20 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#191321]">
                    <Lightning size={16} weight="duotone" className="text-[#4A7C59]" />
                    Regional Clean Grid Telemetry
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#52475A]">
                    Live UK National Grid carbon intensity and clean power mix
                    per postcode for green electric heating decisions.
                  </p>
                </div>

                <div className="border-t border-[#191321]/20 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#191321]">
                    <Compass size={16} weight="duotone" className="text-[#A3430C]" />
                    Real Satellite 3D Terrain &amp; Voice
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#52475A]">
                    Inspect real aerial rooftops, trees, and roads with 3D
                    terrain relief, Gothic dusk view, and live full-duplex voice
                    guidance.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Spread III: Universal Index, Built for Families, Owners, Landlords & Councils */}
        <section id="the-atlas" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mb-8 max-w-2xl">
            <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#A3430C] uppercase">
              Index · Choose Your View
            </p>
            <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[#191321]">
              One atlas for every household, buyer, landlord, and council
            </h2>
          </div>

          <div className="divide-y divide-[#191321]/18 border-y border-[#191321]/18">
            <Link
              href="/radar?role=tenant"
              data-testid="persona-card-tenant"
              className="group grid gap-4 py-6 transition hover:bg-[#EAE0CC]/70 sm:grid-cols-[240px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <UsersThree size={22} weight="duotone" className="text-[#4A7C59]" />
                <span className="font-display text-lg font-bold text-[#191321]">
                  Families &amp; Tenants
                </span>
              </div>
              <p className="text-sm text-[#52475A]">
                See clearly why winter walls trap moisture, check Awaab&apos;s
                Law repair deadlines, and export a calm, printable evidence
                letter.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3430C] transition group-hover:translate-x-1">
                Inspect a home
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>

            <Link
              href="/radar?role=landlord"
              data-testid="persona-card-landlord"
              className="group grid gap-4 py-6 transition hover:bg-[#EAE0CC]/70 sm:grid-cols-[240px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <Buildings size={22} weight="duotone" className="text-[#A3430C]" />
                <span className="font-display text-lg font-bold text-[#191321]">
                  Homeowners &amp; Landlords
                </span>
              </div>
              <p className="text-sm text-[#52475A]">
                Test insulation, loft wool, and ventilation upgrades inside a
                £10,000 budget and track 2030 EPC-C readiness before spending.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3430C] transition group-hover:translate-x-1">
                Compare upgrades
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>

            <Link
              href="/radar?role=council"
              data-testid="persona-card-council"
              className="group grid gap-4 py-6 transition hover:bg-[#EAE0CC]/70 sm:grid-cols-[240px_1fr_auto] sm:items-center sm:px-4"
            >
              <div className="flex items-center gap-3">
                <GraduationCap size={22} weight="duotone" className="text-[#5B3E9E]" />
                <span className="font-display text-lg font-bold text-[#191321]">
                  Councils &amp; UK Government
                </span>
              </div>
              <p className="text-sm text-[#52475A]">
                Screen pre-1930 terraced streets by Awaab&apos;s Law risk, ONS
                IMD decile, and NHS board, then export a council-ready priority
                CSV with one click.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3430C] transition group-hover:translate-x-1">
                Open street atlas
                <ArrowRight size={14} weight="bold" />
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Built with Kiro + Autonomy plates */}
      <section className="border-t border-[#191321]/10 bg-[#F6EEDC] px-4 py-10 sm:px-6">
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#191321]/15 bg-[#FFFDF6] p-5">
            <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#5B3E9E] uppercase">
              Built with Kiro
            </p>
            <h2 className="font-display mt-1.5 text-xl font-bold text-[#191321]">
              Spec-first, with Kiro Crew
            </h2>
            <p className="font-book mt-2 text-sm leading-relaxed text-[#52475A]">
              MoulderGeist was built spec-first with Kiro: 7 EARS specs, 6
              steering files, 3 agent hooks, 3 custom agents, and a committed
              Kiro Crew MCP bridge. Kiro Crew built the physics engine, the
              statutory clocks, and the test suite. Antigravity built the
              book-atlas interface, the 3D satellite rendering, and the
              deployment. The split is documented openly, never blurred.
            </p>
            <p className="mt-3 text-sm">
              <a
                href="https://github.com/vaibhav4046/mouldergeist/tree/main/.kiro"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#C85A17] underline"
              >
                Read the Kiro specs
              </a>{" "}
              <span className="text-[#52475A]">or</span>{" "}
              <a
                href="https://github.com/vaibhav4046/mouldergeist/blob/main/docs/11-kiro-writeup.md"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#C85A17] underline"
              >
                how Kiro was used
              </a>
            </p>
          </div>

          <div
            data-testid="autonomy-panel"
            className="rounded-xl border border-[#191321]/15 bg-[#FFFDF6] p-5"
          >
            <p className="font-editorial text-xs font-bold tracking-[0.2em] text-[#5B3E9E] uppercase">
              What the Archivist may do
            </p>
            <h2 className="font-display mt-1.5 text-xl font-bold text-[#191321]">
              Autonomy, stated plainly
            </h2>
            <ul className="font-book mt-2 space-y-2 text-sm leading-relaxed text-[#52475A]">
              <li>
                <strong className="text-[#191321]">AUTO:</strong> postcode
                lookup, weather and EPC fetch, and voice navigation such as
                opening tabs or setting warmth.
              </li>
              <li>
                <strong className="text-[#191321]">NOTIFY:</strong> drafting
                a Fix-It plan, shown with its fabric-guard report, and
                voice-initiated postcode changes, announced before scanning.
                Nothing is applied to a home.
              </li>
              <li>
                <strong className="text-[#191321]">APPROVE:</strong>{" "}
                downloading or exporting a plan or evidence pack, only when
                you tap it.
              </li>
              <li>
                <strong className="text-[#191321]">BLOCK:</strong> legal
                claims, statements that a home has damp, and applying any
                retrofit to a home. The Archivist shows modelled estimates
                and refers you to a human caseworker or surveyor.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Deep Ink Colophon Footer */}
      <footer className="border-t border-[#F2E9D8]/16 bg-[#120D1A] px-4 py-8 text-center text-xs text-[#C9BEA8] sm:px-6">
        <p className="font-book mx-auto max-w-3xl leading-relaxed">
          <strong className="font-semibold text-[#F2E9D8]">
            This is a model, not an inspection.
          </strong>{" "}
          MoulderGeist estimates condensation and mould risk from public England
          and Wales EPC data, Environment Agency river gauges, National Grid
          carbon data, and{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[#F2E9D8]"
          >
            Weather data by Open-Meteo.com
          </a>
          . Contains public sector information licensed under the Open
          Government Licence v3.0. Always verify physical damp on site with a
          qualified surveyor. For help, contact Shelter, Citizens Advice, or
          your local council&apos;s environmental health team.
        </p>
      </footer>
    </div>
  );
}
