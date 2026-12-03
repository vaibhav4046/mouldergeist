# Design: Production Reliability, Layout Polish & Multilingual Full-Duplex Companion Voice

## Architecture
1. **Caching & Concurrency (`src/lib/cache.ts`, `src/lib/single-flight.ts`)**:
   - Hybrid Redis + bounded true-LRU in-memory TTL store with single in-flight Redis connection lock, 30s circuit-breaker recovery, and `singleFlight` request coalescing.
   - Bounded LRU caches (`<= 500` entries) across `epc-client.ts`, `weather-client.ts`, and `postcode-client.ts`.
   - Degraded weather/EPC fallbacks use a short 20s TTL in `radar-service.ts` so transient upstream outages never poison cache for 5 minutes.
2. **API Guarding & Security (`src/lib/api-guard.ts`, `next.config.ts`, `src/app/api/**`)**:
   - Sliding-window per-IP rate limiting (preferring `x-vercel-forwarded-for` / `cf-connecting-ip`), `readJsonWithLimit` byte ceilings, and `X-Request-Id` correlation on all 9 routes.
   - `next.config.ts` sets `poweredByHeader: false`, CSP, HSTS, COOP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy: microphone=(self)`.
3. **Multilingual Full-Duplex Frankenstein Companion (`src/lib/duplex-voice.ts`, `src/lib/voice-intent.ts`, `src/lib/speech-sync.ts`, `src/app/api/voice/*`, `src/components/VoiceConciergeDock.tsx`)**:
   - `/api/voice/transcribe` uses Groq `whisper-large-v3-turbo` with no hardcoded language lock (`response_format: verbose_json`) to auto-detect 99+ languages.
   - `computeAdaptivePauseMs` extends turn wait (~1550 ms) on trailing conjunctions/fillers and short openers so natural pauses never chop sentences, while `isLikelySelfEcho` uses Unicode property escapes (`\p{L}\p{N}`) for non-Latin scripts.
   - `/api/voice/assistant` respects explicit `action: null` from Groq (preventing regex tab hijacks on casual chat), speaks warmly in 1818 Frankenstein Archivist companion voice in the user's detected language, and moves untrusted telemetry out of `role: "system"`.
   - `VoiceConciergeDock.tsx` anchors cleanly at bottom-right (zero collision with bottom-left `HygrothermalHud`), keeps header buttons strictly `<= 2` shrink-0 controls with a dedicated Stop/Mute/Language rail when expanded, and honours `prefers-reduced-motion`.
