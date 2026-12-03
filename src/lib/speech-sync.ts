export interface SpeechCallbacks {
  onLevel: (level: number) => void;
  onStart: () => void;
  onEnd: () => void;
}

export interface SpeechController {
  stop: () => void;
}

const activeStoppers = new Set<() => void>();
let speechGeneration = 0;

/**
 * Registers an external audio stopper (e.g. a streamed drawer MP3 player)
 * so global stopAllSpeech() halts it before another voice starts.
 */
export function registerSpeechStopper(fn: () => void): () => void {
  activeStoppers.add(fn);
  return () => {
    activeStoppers.delete(fn);
  };
}

/**
 * Hard-stops any active audio element, in-flight TTS stream, Web Speech utterance,
 * or lip-sync animation loop immediately. Safe to call repeatedly.
 */
export function stopAllSpeech(): void {
  speechGeneration += 1;
  const stoppers = Array.from(activeStoppers);
  for (const stopFn of stoppers) {
    try {
      stopFn();
    } catch {
      // ensure all active voices stop cleanly
    }
  }
  activeStoppers.clear();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore SSR / browser synthesis cancel errors
    }
  }
}

function detectReplyLang(script: string, hintLang?: string): string {
  if (hintLang && /^[a-z]{2}(-[A-Z]{2})?$/i.test(hintLang)) return hintLang;
  if (/[\u0900-\u097F]/.test(script)) return "hi-IN";
  if (/[\u0600-\u06FF]/.test(script)) return "ar-SA";
  if (/[\u4E00-\u9FFF]/.test(script)) return "zh-CN";
  if (/[\u0400-\u04FF]/.test(script)) return "ru-RU";
  if (/[\u0980-\u09FF]/.test(script)) return "bn-IN";
  if (/[\u0B80-\u0BFF]/.test(script)) return "ta-IN";
  return "en-GB";
}

function pickNaturalVoiceForLang(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const prefix = lang.split("-")[0].toLowerCase();
  const exactRe = new RegExp(`^${lang.replace("-", "[-_]")}`, "i");
  const prefixRe = new RegExp(`^${prefix}\\b`, "i");
  return (
    voices.find((v) => exactRe.test(v.lang) && /(google|natural|neural|libby|ryan|sonia|serena)/i.test(v.name)) ??
    voices.find((v) => exactRe.test(v.lang)) ??
    voices.find((v) => prefixRe.test(v.lang) && /(google|natural|neural)/i.test(v.name)) ??
    voices.find((v) => prefixRe.test(v.lang)) ??
    voices.find((v) => /en-GB/i.test(v.lang)) ??
    null
  );
}

function clipOnWordBoundary(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace).trim() : cut.trim();
}

export async function speakWithLipSync(
  script: string,
  callbacks: SpeechCallbacks,
  options?: { role?: "tenant" | "landlord" | "council"; lang?: string; signal?: AbortSignal },
): Promise<SpeechController> {
  // Never layer two overlapping voices; bump monotonic turn generation
  stopAllSpeech();
  const myGeneration = speechGeneration;

  let stopped = Boolean(options?.signal?.aborted);
  const isStale = () => stopped || myGeneration !== speechGeneration;
  let rafId = 0;
  let audio: HTMLAudioElement | null = null;
  let objectUrl: string | null = null;
  let audioCtx: AudioContext | null = null;
  let syntheticTimer: number | null = null;
  let smoothedLevel = 0;
  let cleaned = false;

  const internalAbort = new AbortController();

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    stopped = true;
    activeStoppers.delete(cleanup);
    try {
      internalAbort.abort();
    } catch {
      // ignore abort
    }
    if (rafId) window.cancelAnimationFrame(rafId);
    if (syntheticTimer !== null) window.clearInterval(syntheticTimer);
    if (audio) {
      try {
        audio.pause();
        audio.onended = null;
        audio.src = "";
      } catch {
        // ignore media reset
      }
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis cancel
      }
    }
    callbacks.onLevel(0);
    callbacks.onEnd();
  };

  activeStoppers.add(cleanup);

  if (options?.signal) {
    if (options.signal.aborted) {
      cleanup();
      return { stop: cleanup };
    }
    options.signal.addEventListener("abort", cleanup, { once: true });
  }

  try {
    const res = await fetch("/api/briefing/audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: internalAbort.signal,
      body: JSON.stringify({
        role: options?.role ?? "tenant",
        customScript: clipOnWordBoundary(script, 415),
      }),
    });

    if (isStale()) {
      cleanup();
      return { stop: cleanup };
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("audio/mpeg")) {
      const blob = await res.blob();
      if (isStale()) {
        cleanup();
        return { stop: cleanup };
      }
      objectUrl = URL.createObjectURL(blob);
      audio = new Audio(objectUrl);
      audio.crossOrigin = "anonymous";

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaElementSource(audio);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyser.connect(audioCtx.destination);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const pump = () => {
          if (stopped || !audio || audio.paused || audio.ended) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const centered = (data[i] - 128) / 128;
            sumSq += centered * centered;
          }
          const raw = Math.min(1, Math.sqrt(sumSq / data.length) * 3.8);
          smoothedLevel = smoothedLevel * 0.6 + raw * 0.4;
          callbacks.onLevel(smoothedLevel);
          rafId = window.requestAnimationFrame(pump);
        };

        audio.onended = cleanup;
        await audio.play();
        if (isStale()) {
          cleanup();
          return { stop: cleanup };
        }
        callbacks.onStart();
        if (audioCtx.state === "suspended") await audioCtx.resume();
        rafId = window.requestAnimationFrame(pump);
        return { stop: cleanup };
      }

      // Audio playback without AnalyserNode fallback
      audio.onended = cleanup;
      await audio.play();
      if (isStale()) {
        cleanup();
        return { stop: cleanup };
      }
      callbacks.onStart();
      let t = 0;
      syntheticTimer = window.setInterval(() => {
        t += 0.25;
        const raw = 0.25 + Math.abs(Math.sin(t * 2.7)) * 0.65;
        smoothedLevel = smoothedLevel * 0.6 + raw * 0.4;
        callbacks.onLevel(smoothedLevel);
      }, 65);
      return { stop: cleanup };
    }
  } catch {
    if (audio || audioCtx || objectUrl) {
      try {
        audio?.pause();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        if (audioCtx) void audioCtx.close().catch(() => {});
      } catch {
        // ignore reset
      }
      audio = null;
      objectUrl = null;
      audioCtx = null;
    }
    if (isStale()) {
      cleanup();
      return { stop: cleanup };
    }
  }

  // Fallback: natural multilingual Web Speech API + smoothed syllable lip-sync envelope
  if (!isStale() && typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(script);
    const resolvedLang = detectReplyLang(script, options?.lang);
    utter.lang = resolvedLang;
    utter.rate = 1.02;
    utter.pitch = 1.0;
    const matchedVoice = pickNaturalVoiceForLang(resolvedLang);
    if (matchedVoice) utter.voice = matchedVoice;
    callbacks.onStart();
    let t = 0;
    syntheticTimer = window.setInterval(() => {
      t += 0.35;
      const raw = 0.2 + Math.abs(Math.sin(t * 2.4)) * 0.65;
      smoothedLevel = smoothedLevel * 0.6 + raw * 0.4;
      callbacks.onLevel(smoothedLevel);
    }, 70);
    utter.onend = cleanup;
    utter.onerror = cleanup;
    window.speechSynthesis.speak(utter);
    return { stop: cleanup };
  }

  cleanup();
  return { stop: cleanup };
}
