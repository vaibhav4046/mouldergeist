# Requirements: Production Reliability, Layout Polish & Natural Full-Duplex Voice

## EARS Requirements

### REQ-PRV-1: Zero Overlap in Voice Dock (Collapsed, Speaking, Thinking, Expanded, Live Call)
- **WHEN** `VoiceConciergeDock` enters `speaking`, `thinking`, or `duplexActive` states at `1920x1080`, `1440x900`, `1280x720`, or `390x844`, **THE SYSTEM SHALL** keep the `Stop`, `Live Call` / `End`, `Mic Mute`, and `Ask the Archivist` header elements strictly non-overlapping with `shrink-0` action buttons and zero horizontal text crush.
- **WHEN** `duplexActive` is true, **THE SYSTEM SHALL** repurpose the microphone control as a live Mic Mute/Unmute toggle (instead of duplicating the `End` call action) and place the `Stop` button cleanly without colliding with adjacent buttons or status pills.
- **WHEN** map status banners or the collapsed-drawer re-open chip render inside `MoulderGeistCockpit`, **THE SYSTEM SHALL** position them clear of MapLibre top-center mode buttons and top-right zoom controls.

### REQ-PRV-2: Natural Full-Duplex Live Call & Echo Suppression
- **WHEN** the Archivist is speaking or within `800 ms` of ending speech, **THE SYSTEM SHALL** suppress both multi-word and single-word speaker self-echo in `isLikelySelfEcho` while allowing genuine human barge-in via VAD (`>= 180 ms` sustained speech) or non-echo transcript (`>= 4` chars).
- **WHEN** the user says a short halt phrase (`stop`, `wait`, `hold on`, `pause`) during playback, **THE SYSTEM SHALL** stop speech immediately without firing a redundant LLM request.
- **WHEN** `/api/voice/assistant` handles a conversational turn, **THE SYSTEM SHALL** receive live environmental and civic context (ward, country, IMD decile, NHS board, outdoor temp/RH, outdoor NO2/PM2.5, clean grid %) so the Archivist answers real street questions accurately in natural British English.
- **WHEN** a newer speech turn starts before a slow TTS fetch finishes, **THE SYSTEM SHALL** enforce a monotonic speech generation guard in `speech-sync.ts` so stale audio can never play over a newer turn.

### REQ-PRV-3: Backend Scalability, Consistency & Reliability
- **THE SYSTEM SHALL** implement true LRU promotion, single-flight request coalescing (`cacheGetOrLoad`), and 30-second Redis reconnect self-healing in `src/lib/cache.ts` so concurrent requests for the same postcode never trigger thundering-herd upstream bursts.
- **THE SYSTEM SHALL** enforce bounded per-IP sliding-window rate limiting (`src/lib/api-guard.ts`, HTTP 429 + `Retry-After`) on LLM, TTS, and Whisper routes, strict upload size and timeout guards on `/api/voice/transcribe`, bounded LRU caches in `postcode-client.ts`, and consistent `Cache-Control` + `X-Request-Id` headers across all API routes.
