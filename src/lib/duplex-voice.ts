export interface DuplexTurnConfig {
  bargeInHoldMs?: number;
  minUtteranceMs?: number;
  endOfTurnSilenceMs?: number;
  floorMultiplier?: number;
  minSpeechRms?: number;
}

export interface DuplexStepInput {
  rms: number;
  dtMs: number;
  agentSpeaking: boolean;
}

export interface DuplexStepResult {
  micLevel: number;
  isSpeechFrame: boolean;
  shouldBargeIn: boolean;
  shouldCommitTurn: boolean;
  noiseFloor: number;
  threshold: number;
}

/**
 * Pure frame-by-frame Voice Activity Detection (VAD) and turn-taking tracker.
 * Rejects brief transient desk noises (<160 ms), triggers low-latency human barge-in,
 * and endpoints conversational turns cleanly after 750 ms of post-speech pause.
 */
export class DuplexTurnTracker {
  private readonly bargeInHoldMs: number;
  private readonly minUtteranceMs: number;
  private readonly endOfTurnSilenceMs: number;
  private readonly floorMultiplier: number;
  private readonly minSpeechRms: number;

  private noiseFloor = 0.015;
  private continuousSpeechMs = 0;
  private totalUtteranceMs = 0;
  private silenceMs = 0;
  private bargeInFired = false;

  constructor(config: DuplexTurnConfig = {}) {
    this.bargeInHoldMs = config.bargeInHoldMs ?? 160;
    this.minUtteranceMs = config.minUtteranceMs ?? 220;
    this.endOfTurnSilenceMs = config.endOfTurnSilenceMs ?? 750;
    this.floorMultiplier = config.floorMultiplier ?? 2.8;
    this.minSpeechRms = config.minSpeechRms ?? 0.055;
  }

  getThreshold(): number {
    return Math.max(this.noiseFloor * this.floorMultiplier, this.minSpeechRms);
  }

  getNoiseFloor(): number {
    return this.noiseFloor;
  }

  resetTurn(): void {
    this.continuousSpeechMs = 0;
    this.totalUtteranceMs = 0;
    this.silenceMs = 0;
    this.bargeInFired = false;
  }

  step(input: DuplexStepInput): DuplexStepResult {
    const dt = Math.max(0, Math.min(250, input.dtMs));
    const rms = Math.max(0, Math.min(1, input.rms));
    const threshold = this.getThreshold();
    const isSpeech = rms >= threshold;

    let shouldBargeIn = false;
    let shouldCommitTurn = false;

    if (isSpeech) {
      this.continuousSpeechMs += dt;
      this.silenceMs = 0;

      // Do not accumulate user turn while echo/agent playback might still leak; wait for barge-in or agent silent
      if (!input.agentSpeaking || this.continuousSpeechMs >= this.bargeInHoldMs) {
        this.totalUtteranceMs += dt;
      }

      if (
        input.agentSpeaking &&
        !this.bargeInFired &&
        this.continuousSpeechMs >= this.bargeInHoldMs
      ) {
        this.bargeInFired = true;
        shouldBargeIn = true;
      }
    } else {
      // Adapt ambient noise floor slowly during genuine silence
      if (this.totalUtteranceMs === 0) {
        const nextFloor = this.noiseFloor * 0.94 + rms * 0.06;
        this.noiseFloor = Math.max(0.005, Math.min(0.08, nextFloor));
      }

      // Brief 1-frame reset on transient spike before barge-in threshold
      this.continuousSpeechMs = 0;
      if (this.bargeInFired && !input.agentSpeaking) {
        this.bargeInFired = false;
      }

      if (this.totalUtteranceMs > 0) {
        this.silenceMs += dt;
        if (
          this.totalUtteranceMs >= this.minUtteranceMs &&
          this.silenceMs >= this.endOfTurnSilenceMs
        ) {
          shouldCommitTurn = true;
          this.resetTurn();
        } else if (this.silenceMs >= this.endOfTurnSilenceMs * 1.5) {
          // Discard tiny stray clicks that never reached minUtteranceMs
          this.resetTurn();
        }
      }
    }

    return {
      micLevel: Math.min(1, rms * 4.2),
      isSpeechFrame: isSpeech,
      shouldBargeIn,
      shouldCommitTurn,
      noiseFloor: this.noiseFloor,
      threshold,
    };
  }
}

export interface MicMonitorCallbacks {
  onMicLevel?: (level: number) => void;
  onSpeechStart?: () => void;
  onBargeIn?: () => void;
  onTurnSilence?: () => void;
}

export interface MicMonitorController {
  stream: MediaStream;
  setAgentSpeaking: (speaking: boolean) => void;
  setMicMuted: (muted: boolean) => void;
  resetTurn: () => void;
  stop: () => void;
}

export async function createMicMonitor(
  callbacks: MicMonitorCallbacks,
  config?: DuplexTurnConfig,
): Promise<MicMonitorController> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const tracker = new DuplexTurnTracker(config);
  let agentSpeaking = false;
  let micMuted = false;
  let stopped = false;
  let rafId = 0;
  let speechNotified = false;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  let audioCtx: AudioContext | null = null;
  if (AudioCtx) {
    audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => {});
    }
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    let lastTs = performance.now();

    const loop = (now: number) => {
      if (stopped) return;
      const dtMs = Math.max(8, now - lastTs);
      lastTs = now;

      if (micMuted) {
        callbacks.onMicLevel?.(0);
        rafId = window.requestAnimationFrame(loop);
        return;
      }

      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const centered = (data[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const stepRes = tracker.step({ rms, dtMs, agentSpeaking });

      callbacks.onMicLevel?.(stepRes.micLevel);

      if (stepRes.shouldBargeIn) {
        callbacks.onBargeIn?.();
      }
      if (stepRes.isSpeechFrame && !speechNotified && (!agentSpeaking || stepRes.shouldBargeIn)) {
        speechNotified = true;
        callbacks.onSpeechStart?.();
      }
      if (stepRes.shouldCommitTurn) {
        speechNotified = false;
        callbacks.onTurnSilence?.();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
  }

  return {
    stream,
    setAgentSpeaking: (next: boolean) => {
      agentSpeaking = next;
    },
    setMicMuted: (next: boolean) => {
      micMuted = next;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
      if (next) {
        speechNotified = false;
        tracker.resetTurn();
        callbacks.onMicLevel?.(0);
      }
    },
    resetTurn: () => {
      speechNotified = false;
      tracker.resetTurn();
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      stream.getTracks().forEach((track) => track.stop());
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
      callbacks.onMicLevel?.(0);
    },
  };
}

const HALT_PHRASE_RE =
  /^(?:stop|stop talking|stop speaking|pause|wait|hold on|one second|quiet|be quiet|cancel|never mind|nevermind)[\s.!?]*$/i;

/**
 * Recognizes brief natural halt cues so users can silence the Archivist mid-sentence
 * without triggering a redundant LLM round-trip.
 */
export function isHaltCommand(candidate: string): boolean {
  return HALT_PHRASE_RE.test(candidate.trim());
}

/**
 * Prevents laptop speaker leakage from re-triggering the voice loop by comparing
 * incoming words against the assistant's active or just-finished spoken sentence.
 */
export function isLikelySelfEcho(
  candidate: string,
  activeSpoken: string,
  strictSingleWord = false,
): boolean {
  if (isHaltCommand(candidate)) return false;

  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3);

  const candWords = norm(candidate);
  const spokenSet = new Set(norm(activeSpoken));
  if (spokenSet.size === 0 || candWords.length === 0) return false;

  if (candWords.length === 1) {
    if (!strictSingleWord) return false;
    return candWords[0].length >= 4 && spokenSet.has(candWords[0]);
  }

  let hits = 0;
  for (const w of candWords) {
    if (spokenSet.has(w)) hits++;
  }
  const threshold = strictSingleWord ? 0.5 : 0.55;
  return hits / candWords.length >= threshold;
}
