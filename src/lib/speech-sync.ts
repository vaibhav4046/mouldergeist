export interface SpeechCallbacks {
  onLevel: (level: number) => void;
  onStart: () => void;
  onEnd: () => void;
}

export interface SpeechController {
  stop: () => void;
}

export async function speakWithLipSync(
  script: string,
  callbacks: SpeechCallbacks,
  options?: { role?: "tenant" | "landlord" | "council" },
): Promise<SpeechController> {
  let stopped = false;
  let rafId = 0;
  let audio: HTMLAudioElement | null = null;
  let objectUrl: string | null = null;
  let audioCtx: AudioContext | null = null;
  let syntheticTimer: number | null = null;

  const cleanup = () => {
    stopped = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (syntheticTimer !== null) window.clearInterval(syntheticTimer);
    if (audio) {
      audio.pause();
      audio.onended = null;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    callbacks.onLevel(0);
    callbacks.onEnd();
  };

  try {
    const res = await fetch("/api/briefing/audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: options?.role ?? "tenant",
        customScript: script.slice(0, 415),
      }),
    });

    if (stopped) return { stop: cleanup };

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("audio/mpeg")) {
      const blob = await res.blob();
      if (stopped) return { stop: cleanup };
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
          const rms = Math.sqrt(sumSq / data.length);
          callbacks.onLevel(Math.min(1, rms * 3.8));
          rafId = window.requestAnimationFrame(pump);
        };

        callbacks.onStart();
        audio.onended = cleanup;
        await audio.play();
        if (audioCtx.state === "suspended") await audioCtx.resume();
        rafId = window.requestAnimationFrame(pump);
        return { stop: cleanup };
      }

      // Audio playback without AnalyserNode fallback
      callbacks.onStart();
      audio.onended = cleanup;
      let t = 0;
      syntheticTimer = window.setInterval(() => {
        t += 0.25;
        callbacks.onLevel(0.25 + Math.abs(Math.sin(t * 2.7)) * 0.65);
      }, 65);
      await audio.play();
      return { stop: cleanup };
    }
  } catch {
    // Fall through cleanly to Web Speech fallback
  }

  // Fallback: Web Speech API + natural syllable lip-sync envelope
  if (!stopped && typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(script);
    utter.lang = "en-GB";
    callbacks.onStart();
    let t = 0;
    syntheticTimer = window.setInterval(() => {
      t += 0.35;
      callbacks.onLevel(0.2 + Math.abs(Math.sin(t * 2.4)) * 0.65);
    }, 70);
    utter.onend = cleanup;
    utter.onerror = cleanup;
    window.speechSynthesis.speak(utter);
    return { stop: cleanup };
  }

  cleanup();
  return { stop: cleanup };
}
