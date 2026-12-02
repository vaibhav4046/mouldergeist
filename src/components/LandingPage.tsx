"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Landmark,
  Mic,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
  Volume2,
  VolumeX,
  Wrench,
  Layers,
  Cpu,
} from "lucide-react";
import { HeroThreeScene } from "./HeroThreeScene";
import { DeweyDoodle } from "./DeweyDoodle";
import { speakWithLipSync, type SpeechController } from "@/lib/speech-sync";

const QUICK_POSTCODES = [
  { code: "L15 3JA", city: "Liverpool" },
  { code: "M14 6PR", city: "Manchester" },
  { code: "E1 4AA", city: "London" },
  { code: "CF24 4AJ", city: "Cardiff" },
  { code: "EH1 1YZ", city: "Edinburgh" },
];

const INTRO_SCRIPT =
  "Hi! I'm Dewey. Tell me any UK postcode, or drop the heating in 3D, and I'll show you why cold walls trap condensation and which home fixes stop black mould fastest.";

export function LandingPage() {
  const router = useRouter();
  const [postcode, setPostcode] = useState("L15 3JA");
  const [speaking, setSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [miniTemp, setMiniTemp] = useState(19);
  const speechCtrlRef = useRef<SpeechController | null>(null);

  const launchRadar = (targetPostcode?: string) => {
    const clean = (targetPostcode ?? postcode).trim() || "L15 3JA";
    router.push(`/radar?postcode=${encodeURIComponent(clean)}`);
  };

  const handleHearDewey = async () => {
    if (speaking && speechCtrlRef.current) {
      speechCtrlRef.current.stop();
      speechCtrlRef.current = null;
      setSpeaking(false);
      setSpeechLevel(0);
      return;
    }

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
      { role: "tenant" }
    );
  };

  // Simple psychrometric preview for Card 3 cold-snap slider
  const previewSurfaceRh = Math.min(
    99,
    Math.round(74 + Math.max(0, 20 - miniTemp) * 3.8)
  );
  const previewHighRisk = previewSurfaceRh >= 80;

  return (
    <div className="min-h-screen bg-[#07040F] text-[#F5F2FF] selection:bg-[#9E63FF]/40">
      {/* Top Compact Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#9E63FF]/20 bg-[#07040F]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#9E63FF]/40 bg-[#9E63FF]/15 text-sm font-bold text-[#C7A6FF]">
              MG
            </span>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">
                MoulderGeist
              </span>
              <span className="ml-2 hidden rounded-full border border-[#2DE2A0]/35 bg-[#2DE2A0]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#2DE2A0] sm:inline-block">
                Kiroween 2026
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5">
            <Link
              href="/radar?skipTour=1"
              className="hidden rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-[#9E63FF]/50 hover:text-white sm:inline-flex"
            >
              Skip Tour
            </Link>
            <Link
              href="/radar"
              data-testid="nav-open-radar"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8E4DFF] to-[#6B21FF] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(142,77,255,0.45)] transition hover:brightness-110"
            >
              Open 3D Street Map
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Atmospheric Three.js Hero */}
      <section className="relative overflow-hidden border-b border-[#9E63FF]/20">
        <HeroThreeScene />

        <div className="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.25fr_0.9fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#9E63FF]/40 bg-[#140B29]/80 px-3.5 py-1.5 text-xs font-medium text-[#D6C2FF] backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#2DE2A0]" />
              UK Building Physics + Awaab&apos;s Law Rights + Voice AI in 3D
            </div>

            <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
              Black mould isn&apos;t your lifestyle.{" "}
              <span className="bg-gradient-to-r from-[#C7A6FF] via-[#9E63FF] to-[#2DE2A0] bg-clip-text text-transparent">
                See why damp forms in 3D.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#CFC6E8] sm:text-lg">
              Enter any UK postcode to explore a live 3D street built from real
              government home-energy records and weather forecasts. Watch cold
              walls trigger condensation mist, test £10k fixes, or ask Dewey by
              voice.
            </p>

            {/* Instant Postcode Launcher */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                launchRadar();
              }}
              className="flex flex-col gap-2.5 rounded-2xl border border-[#9E63FF]/35 bg-[#120A24]/85 p-2.5 shadow-[0_12px_45px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:flex-row sm:items-center"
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
                placeholder="Enter UK postcode (e.g. L15 3JA)"
                className="w-full rounded-xl border border-transparent bg-[#1B1035] px-4 py-3 text-sm font-semibold tracking-wide text-white placeholder:text-[#8E7DB5] focus:border-[#9E63FF] focus:outline-none"
              />
              <button
                type="submit"
                data-testid="landing-launch-btn"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9E63FF] to-[#2DE2A0] px-5 py-3 text-sm font-bold text-[#07040F] shadow-lg transition hover:brightness-110"
              >
                Explore 3D Street
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Postcode Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#9A8AC2]">
                Quick launch:
              </span>
              {QUICK_POSTCODES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setPostcode(item.code);
                    launchRadar(item.code);
                  }}
                  className="rounded-lg border border-[#9E63FF]/30 bg-[#150C2B]/80 px-2.5 py-1 text-xs font-medium text-[#DED4FA] transition hover:border-[#2DE2A0]/60 hover:bg-[#1E123B] hover:text-white"
                >
                  {item.code}{" "}
                  <span className="text-[#9A8AC2]">{item.city}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Dewey Lip-Syncing Companion Card */}
          <div className="rounded-3xl border border-[#9E63FF]/35 bg-[#120926]/80 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2DE2A0]">
                  Voice Guide Ready
                </p>
                <h2 className="text-lg font-bold text-white">
                  Meet Dewey, your 3D Damp Guide
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#9E63FF]/35 bg-[#9E63FF]/15 px-2.5 py-1 text-[11px] font-medium text-[#D6C2FF]">
                <Mic className="h-3 w-3 text-[#2DE2A0]" />
                Whisper + TTS
              </span>
            </div>

            <div className="my-5 flex flex-col items-center gap-4 sm:flex-row">
              <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl border border-[#9E63FF]/30 bg-gradient-to-b from-[#1D1038] to-[#0E071D]">
                <DeweyDoodle
                  state={speaking ? "warn" : "calm"}
                  hauntScore={speaking ? 62 : 28}
                  surfaceRhPct={speaking ? 81 : 64}
                  speaking={speaking}
                  speechLevel={speechLevel}
                />
              </div>

              <div className="space-y-3">
                <p className="rounded-xl border border-white/10 bg-[#0B0518]/80 p-3 text-xs leading-relaxed text-[#DDD5F5]">
                  &ldquo;{INTRO_SCRIPT}&rdquo;
                </p>

                {/* Live Audio Waveform Indicator */}
                <div className="flex items-center gap-1.5">
                  {[0.35, 0.7, 1, 0.8, 0.45, 0.9, 0.6].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 rounded-full bg-gradient-to-t from-[#9E63FF] to-[#2DE2A0] transition-all duration-75"
                      style={{
                        height: speaking
                          ? `${Math.max(8, Math.round(10 + speechLevel * 24 * mult))}px`
                          : "8px",
                        opacity: speaking ? 0.95 : 0.35,
                      }}
                    />
                  ))}
                  <span className="ml-2 text-[11px] font-medium text-[#A998D1]">
                    {speaking
                      ? "Dewey speaking with live lip-sync..."
                      : "Click to hear Dewey introduce the map"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                data-testid="landing-hear-dewey-btn"
                onClick={handleHearDewey}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#2DE2A0]/50 bg-[#2DE2A0]/15 px-4 py-2.5 text-sm font-semibold text-[#8CFFDA] transition hover:bg-[#2DE2A0]/25"
              >
                {speaking ? (
                  <>
                    <VolumeX className="h-4 w-4" />
                    Stop Dewey
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    Hear Dewey Explain
                  </>
                )}
              </button>
              <Link
                href="/radar"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-[#9E63FF]/60"
              >
                Start Guided Tour
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Who It's For: 3 Clear Plain-English Entry Cards */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#2DE2A0]">
              Built for Everyone in the Home
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Pick your view — zero building-science jargon
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#B7A8DB]">
            Same transparent UK home-energy physics, translated into plain
            actions for renters, landlords, and council officers.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {/* Renters */}
          <Link
            href="/radar?role=tenant"
            data-testid="persona-card-tenant"
            className="group flex flex-col justify-between rounded-2xl border border-[#9E63FF]/30 bg-[#120A24]/90 p-6 transition hover:-translate-y-0.5 hover:border-[#2DE2A0]/60 hover:bg-[#170D2E]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#2DE2A0]/35 bg-[#2DE2A0]/15 text-[#2DE2A0]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-white">For Renters</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#CFC6E8]">
                Show clearly that cold uninsulated walls — not drying clothes —
                cause bedroom condensation. Generate an Awaab&apos;s Law repair
                letter in one click.
              </p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2DE2A0]">
              Check my home &amp; rights
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>

          {/* Landlords */}
          <Link
            href="/radar?role=landlord"
            data-testid="persona-card-landlord"
            className="group flex flex-col justify-between rounded-2xl border border-[#9E63FF]/30 bg-[#120A24]/90 p-6 transition hover:-translate-y-0.5 hover:border-[#FFB454]/60 hover:bg-[#170D2E]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#FFB454]/35 bg-[#FFB454]/15 text-[#FFB454]">
                <Wrench className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-white">For Landlords</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#CFC6E8]">
                Compare retrofit upgrades inside a £10k budget — cavity walls,
                loft top-ups, extractor fans, and trickle vents — ranked by risk
                reduction per £1k.
              </p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#FFB454]">
              Plan £10k fixes
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>

          {/* Councils */}
          <Link
            href="/radar?role=council"
            data-testid="persona-card-council"
            className="group flex flex-col justify-between rounded-2xl border border-[#9E63FF]/30 bg-[#120A24]/90 p-6 transition hover:-translate-y-0.5 hover:border-[#9E63FF]/80 hover:bg-[#170D2E]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#9E63FF]/40 bg-[#9E63FF]/20 text-[#C7A6FF]">
                <Landmark className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-white">For Councils</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#CFC6E8]">
                Triage high-risk pre-1930 terraced streets in real time, review
                72-hour condensation spikes, and export HHSRS-aligned casework
                notes.
              </p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C7A6FF]">
              Open street triage
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </section>

      {/* 4 Animated Motion Showcase Cards */}
      <section className="border-y border-[#9E63FF]/15 bg-[#0C0619]/75 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C7A6FF]">
              Live Motion Capabilities
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Interactive simulations built right into the product
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Card 1: Interactive 3D UK Streets */}
            <div className="rounded-2xl border border-[#9E63FF]/30 bg-[#130B26] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#2DE2A0]">
                    01 · Three.js Haunted Street World
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    Walk real UK terraces in 3D
                  </h3>
                </div>
                <Building2 className="h-5 w-5 text-[#C7A6FF]" />
              </div>
              <p className="mt-2 text-sm text-[#CFC6E8]">
                Orbit smoothly around textured brick homes, pitched slate roofs,
                risk-glowing sash windows, and live condensation mist plumes.
                Click &ldquo;Explore Next Street&rdquo; to stream neighbouring
                roads live.
              </p>
              <div className="mt-4 flex items-end gap-2 rounded-xl border border-white/10 bg-[#0A0515] p-3">
                {[38, 62, 84, 52, 74].map((h, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#6B21FF] via-[#9E63FF] to-[#2DE2A0]/80 animate-pulse"
                      style={{ height: `${h * 0.55}px`, animationDelay: `${i * 180}ms` }}
                    />
                    <span className="text-[10px] text-[#9A8AC2]">#{i + 1}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: Lip-Syncing Voice Guide */}
            <div className="rounded-2xl border border-[#9E63FF]/30 bg-[#130B26] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#C7A6FF]">
                    02 · Conversational Voice Copilot
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    Talk to navigate any postcode or fix
                  </h3>
                </div>
                <Mic className="h-5 w-5 text-[#2DE2A0]" />
              </div>
              <p className="mt-2 text-sm text-[#CFC6E8]">
                Say &ldquo;Check Manchester M14 6PR&rdquo;, &ldquo;Lower heating
                to 14°C&rdquo;, or &ldquo;Run Fix-It Plan&rdquo;. Whisper
                transcribes audio, Groq parses actions, and Dewey speaks back
                with live Web Audio lip-sync.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 rounded-xl border border-white/10 bg-[#0A0515] p-3 text-xs text-[#D6C2FF]">
                <span className="rounded-md bg-[#9E63FF]/20 px-2.5 py-1">
                  &ldquo;Check M14 6PR&rdquo;
                </span>
                <span className="rounded-md bg-[#2DE2A0]/15 px-2.5 py-1 text-[#8CFFDA]">
                  &ldquo;Drop heat to 14°C&rdquo;
                </span>
                <span className="rounded-md bg-[#FFB454]/15 px-2.5 py-1 text-[#FFD494]">
                  &ldquo;Show Awaab rights&rdquo;
                </span>
              </div>
            </div>

            {/* Card 3: Interactive Live Cold-Snap Preview Slider */}
            <div className="rounded-2xl border border-[#9E63FF]/30 bg-[#130B26] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#FFB454]">
                    03 · Instant Psychrometric Math
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    Live 19°C → 14°C Cold-Snap Simulator
                  </h3>
                </div>
                <ThermometerSnowflake className="h-5 w-5 text-[#FFB454]" />
              </div>
              <p className="mt-2 text-sm text-[#CFC6E8]">
                Slide the room warmth below to watch cold interior wall humidity
                surge in real time. The full 3D street updates condensation mist
                on every home in under 5 ms.
              </p>
              <div className="mt-4 rounded-xl border border-white/10 bg-[#0A0515] p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#CFC6E8]">
                    Home warmth: <strong className="text-white">{miniTemp}°C</strong>
                  </span>
                  <span
                    className={
                      previewHighRisk ? "text-[#FF6B8B]" : "text-[#2DE2A0]"
                    }
                  >
                    Wall surface RH: {previewSurfaceRh}%
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={23}
                  value={miniTemp}
                  onChange={(e) => setMiniTemp(Number(e.target.value))}
                  aria-label="Preview home warmth slider"
                  className="mt-2.5 w-full accent-[#9E63FF]"
                />
              </div>
            </div>

            {/* Card 4: £10k Fix-It Planner & Awaab Deadlines */}
            <div className="rounded-2xl border border-[#9E63FF]/30 bg-[#130B26] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#FF6B8B]">
                    04 · Greedy Fix-It Optimizer + Awaab&apos;s Law
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    £10k Fix-It Plan &amp; Statutory Deadlines
                  </h3>
                </div>
                <Layers className="h-5 w-5 text-[#FF6B8B]" />
              </div>
              <p className="mt-2 text-sm text-[#CFC6E8]">
                Every intervention is priced in GBP and stacked until wall
                condensation drops below the critical threshold, alongside clear
                24-hour emergency and 10-day investigation milestones.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg border border-[#FF6B8B]/30 bg-[#FF6B8B]/10 p-2">
                  <div className="font-bold text-[#FF9AB0]">24 Hours</div>
                  <div className="text-[11px] text-[#CFC6E8]">Emergency damp</div>
                </div>
                <div className="rounded-lg border border-[#FFB454]/30 bg-[#FFB454]/10 p-2">
                  <div className="font-bold text-[#FFD494]">10 Days</div>
                  <div className="text-[11px] text-[#CFC6E8]">Inspection</div>
                </div>
                <div className="rounded-lg border border-[#2DE2A0]/30 bg-[#2DE2A0]/10 p-2">
                  <div className="font-bold text-[#8CFFDA]">5 Days</div>
                  <div className="text-[11px] text-[#CFC6E8]">Work start</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Production Infrastructure Strip */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#9E63FF]/25 bg-[#100820] p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C7A6FF]">
            <Cpu className="h-4 w-4 text-[#2DE2A0]" />
            Verified Data &amp; Production Stack
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-[#DED4FA]">
            {[
              "GOV.UK MHCLG EPC API",
              "Open-Meteo 72h Forecast",
              "Postcodes.io Geospatial",
              "Three.js 3D Street Engine",
              "MapLibre GL 3D Geo",
              "Groq Qwen 3.8 + Whisper STT",
              "ElevenLabs Voice Sync",
              "Redis + Docker + Kubernetes HPA",
              "Kiro Crew Specs & Hooks",
            ].map((badge) => (
              <span
                key={badge}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-medium"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Non-Diagnostic Footer Disclaimer */}
      <footer className="border-t border-white/10 bg-[#05020B] px-4 py-8 text-center text-xs text-[#9A8AC2] sm:px-6">
        <p className="mx-auto max-w-3xl leading-relaxed">
          This is a model, not an inspection. MoulderGeist estimates
          condensation and mould risk from public UK Energy Performance
          Certificate (EPC) data and weather forecasts. Always verify physical
          damp conditions on site with a qualified surveyor.
        </p>
      </footer>
    </div>
  );
}
