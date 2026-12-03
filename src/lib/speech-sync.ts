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

/**
 * Rough spoken length of a script at ~130 words per minute. Used only as a
 * watchdog bound: if the browser never reports the utterance ended, the
 * caller force-stops rather than leaving the Archivist stuck in "Speaking".
 */
export function estimateSpeechSeconds(script: string): number {
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 5;
  return Math.max(5, Math.ceil(words / 2.2));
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
  let watchdogTimer: number | null = null;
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
    if (watchdogTimer !== null) window.clearTimeout(watchdogTimer);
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

  // Force-stop if the browser never reports the utterance ended. Armed once
  // playback starts; re-armed with the real duration when it is known.
  const armWatchdog = (ms: number) => {
    if (watchdogTimer !== null) window.clearTimeout(watchdogTimer);
    watchdogTimer = window.setTimeout(() => {
      cleanup();
    }, ms);
  };

  activeStoppers.add(cleanup);

  if (options?.signal) {
    if (options.signal.aborted) {
      cleanup();
      return { stop: cleanup };
    }
    options.signal.addEventListener("abort", cleanup, { once: true });
  }

  // Live lip-sync level pump driven by the playing audio element's analyser.
  const startLevelPump = (audioEl: HTMLAudioElement) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(audioEl);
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
      rafId = window.requestAnimationFrame(pump);
      return true;
    } catch {
      return false;
    }
  };

  // Reset partially started audio without ending the turn, so the Web
  // Speech fallback below can still speak. Kept in its own closure: the
  // audio/audioCtx/objectUrl lets are assigned inside the playback
  // closures, so TS narrows them to never inside the fetch catch block.
  const resetAudioResources = () => {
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
  };

  // Fallback level animation when no AnalyserNode is available.
  const startSyntheticLevels = (intervalMs: number, step: number) => {
    let t = 0;
    syntheticTimer = window.setInterval(() => {
      t += step;
      const raw = 0.2 + Math.abs(Math.sin(t * 2.4)) * 0.65;
      smoothedLevel = smoothedLevel * 0.6 + raw * 0.4;
      callbacks.onLevel(smoothedLevel);
    }, intervalMs);
  };

  // Play a fully buffered MP3 (cached briefing or MSE fallback). The audio
  // element drives onStart/onEnd; the watchdog covers a missing onended.
  const playBlobAudio = async (blob: Blob): Promise<SpeechController> => {
    objectUrl = URL.createObjectURL(blob);
    audio = new Audio(objectUrl);
    audio.crossOrigin = "anonymous";
    const audioEl = audio;
    audioEl.onloadedmetadata = () => {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        armWatchdog(Math.ceil(audioEl.duration * 1000) + 15000);
      }
    };
    if (!startLevelPump(audioEl)) {
      startSyntheticLevels(65, 0.25);
    }
    callbacks.onStart();
    audioEl.onended = cleanup;
    armWatchdog(60000);
    await audioEl.play();
    if (stopped) {
      cleanup();
      return { stop: cleanup };
    }
    if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
    return { stop: cleanup };
  };

  // Play a streaming MP3 progressively via MediaSource so the Archivist
  // starts speaking as soon as the first audio arrives, instead of waiting
  // for the whole synthesis. Returns started=true once playback began.
  // On any MSE failure returns started=false plus whatever bytes arrived,
  // so the caller can fall back to the blob path without re-fetching.
  const playMpegProgressively = async (
    body: ReadableStream<Uint8Array>,
  ): Promise<{ started: boolean; chunks: Uint8Array[] }> => {
    const chunks: Uint8Array[] = [];
    const mediaSource = new MediaSource();
    objectUrl = URL.createObjectURL(mediaSource);
    audio = new Audio(objectUrl);
    audio.crossOrigin = "anonymous";
    const audioEl = audio;
    let sourceBuffer: SourceBuffer | null = null;
    let appendChain: Promise<void> = Promise.resolve();
    let appendFailed = false;

    const appendChunk = (value: Uint8Array) => {
      appendChain = appendChain
        .then(
          () =>
            new Promise<void>((resolve) => {
              if (!sourceBuffer || appendFailed) return resolve();
              const doAppend = () => {
                try {
                  // slice() gives a plain ArrayBuffer-backed view, which is
                  // what SourceBuffer.appendBuffer requires.
                  sourceBuffer?.appendBuffer(value.slice());
                } catch {
                  appendFailed = true;
                }
                resolve();
              };
              if (sourceBuffer.updating) {
                // updateend normally fires within milliseconds; the timeout
                // guarantees the append queue can never hang forever if the
                // buffer errors without firing updateend.
                let settled = false;
                const finish = () => {
                  if (settled) return;
                  settled = true;
                  doAppend();
                };
                sourceBuffer.addEventListener("updateend", finish, { once: true });
                window.setTimeout(() => {
                  if (!settled) {
                    settled = true;
                    appendFailed = true;
                    resolve();
                  }
                }, 2000);
              } else {
                doAppend();
              }
            }),
        )
        .catch(() => {
          appendFailed = true;
        });
      return appendChain;
    };

    try {
      await new Promise<void>((resolve, reject) => {
        mediaSource.addEventListener("sourceopen", () => resolve(), { once: true });
        mediaSource.addEventListener("error", () => reject(new Error("media source error")), {
          once: true,
        });
      });
      sourceBuffer = mediaSource.addSourceBuffer("audio/mpeg");
      sourceBuffer.addEventListener("error", () => {
        appendFailed = true;
      });

      audioEl.onloadedmetadata = () => {
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
          armWatchdog(Math.ceil(audioEl.duration * 1000) + 15000);
        }
      };
      if (!startLevelPump(audioEl)) {
        startSyntheticLevels(65, 0.25);
      }

      const reader = body.getReader();
      let firstChunk = true;
      let playStarted = false;
      const pump = (async () => {
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;
            chunks.push(value);
            if (stopped) break;
            await appendChunk(value);
            if (appendFailed) break;
            if (firstChunk) {
              firstChunk = false;
              callbacks.onStart();
              audioEl.onended = cleanup;
              armWatchdog(60000);
              try {
                await audioEl.play();
                playStarted = true;
              } catch {
                // Autoplay blocked: blob fallback plays from a user gesture path instead.
                break;
              }
              if (audioCtx && audioCtx.state === "suspended") {
                await audioCtx.resume().catch(() => {});
              }
            }
          }
        } catch {
          appendFailed = true;
        } finally {
          try {
            await appendChain;
          } catch {
            appendFailed = true;
          }
          if (!appendFailed && mediaSource.readyState === "open") {
            try {
              mediaSource.endOfStream();
            } catch {
              // ignore endOfStream errors on an already-closed source
            }
          }
          if (playStarted) return;
        }
        return;
      })();
      await pump;
      if (playStarted && !appendFailed) return { started: true, chunks };
      return { started: false, chunks };
    } catch {
      return { started: false, chunks };
    }
  };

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
      const cacheMode = res.headers.get("x-mouldergeist-audio-cache") ?? "";
      const streamable =
        cacheMode === "stream" &&
        !!res.body &&
        typeof window !== "undefined" &&
        "MediaSource" in window &&
        MediaSource.isTypeSupported("audio/mpeg");

      if (streamable && res.body) {
        // Dynamic conversational reply: stream it, do not buffer the whole MP3.
        const streamed = await playMpegProgressively(res.body);
        // The user may have pressed Stop while the stream was in flight:
        // never start fallback playback after a stop.
        if (isStale()) {
          cleanup();
          return { stop: cleanup };
        }
        if (streamed.started) return { stop: cleanup };
        if (streamed.chunks.length > 0) {
          const blob = new Blob(streamed.chunks as BlobPart[], { type: "audio/mpeg" });
          return await playBlobAudio(blob);
        }
        // No audio bytes arrived at all: fall through to speech synthesis.
      } else {
        const blob = await res.blob();
        if (isStale()) {
          cleanup();
          return { stop: cleanup };
        }
        return await playBlobAudio(blob);
      }
    }
  } catch {
    resetAudioResources();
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
    if (matchedVoice) {
      try {
        utter.voice = matchedVoice;
      } catch {
        // A non-standard voice object must never kill the turn; the
        // browser default voice speaks instead.
      }
    }
    callbacks.onStart();
    startSyntheticLevels(70, 0.35);
    // Watchdog: some browsers never fire onend when no voice is installed.
    armWatchdog(Math.min(90000, estimateSpeechSeconds(script) * 1000 + 10000));
    utter.onend = cleanup;
    utter.onerror = cleanup;
    window.speechSynthesis.speak(utter);
    return { stop: cleanup };
  }

  cleanup();
  return { stop: cleanup };
}
