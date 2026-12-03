"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  CaretDown,
  CaretUp,
  Microphone,
  MicrophoneSlash,
  PaperPlaneTilt,
  PhoneCall,
  PhoneDisconnect,
  SpeakerHigh,
  SpeakerSlash,
  StopCircle,
} from "@phosphor-icons/react";
import { ArchivistPortrait } from "@/components/ArchivistPortrait";
import {
  computeAdaptivePauseMs,
  createMicMonitor,
  isHaltCommand,
  isLikelySelfEcho,
  type MicMonitorController,
} from "@/lib/duplex-voice";
import {
  type SpeechController,
  speakWithLipSync,
  stopAllSpeech,
} from "@/lib/speech-sync";
import type {
  MascotState,
  PersonaRole,
  PostcodeInfo,
  RadarProperty,
  WeatherSnapshot,
} from "@/lib/types";
import type { UkOpenContext } from "@/lib/uk-open-data";
import type { VoiceAction } from "@/lib/voice-intent";

interface VoiceConciergeDockProps {
  role: PersonaRole;
  currentPostcode: string;
  postcode?: PostcodeInfo;
  weather?: WeatherSnapshot;
  ukContext?: UkOpenContext | null;
  indoorTempC: number;
  indoorRhPct: number;
  mascotState: MascotState;
  hauntScore: number;
  selectedProperty: RadarProperty | null;
  onAction: (action: VoiceAction) => void;
}

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
}

const QUICK_PROMPTS = [
  "Drop heat to 14°C",
  "Build fix plan",
  "Should I open a window?",
  "Switch to council",
];

interface BrowserSpeechRecognitionResultItem {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal?: boolean;
  0: BrowserSpeechRecognitionResultItem;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex?: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceConciergeDock({
  role,
  currentPostcode,
  postcode,
  weather,
  ukContext,
  indoorTempC,
  indoorRhPct,
  mascotState,
  hauntScore,
  selectedProperty,
  onAction,
}: VoiceConciergeDockProps) {
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [duplexActive, setDuplexActive] = useState(false);
  const [langMode, setLangMode] = useState<"any" | "uk-fast">("any");
  const [micMuted, setMicMuted] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [replyText, setReplyText] = useState(
    "Ask in any language, chat with the Archivist, or start a live call.",
  );
  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const speechCtrlRef = useRef<SpeechController | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const duplexRecRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const micMonitorRef = useRef<MicMonitorController | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const duplexChunksRef = useRef<BlobPart[]>([]);
  const turnTimerRef = useRef<number | null>(null);
  const pendingUtteranceRef = useRef("");
  const hasLiveInterimRef = useRef(false);
  const processedResultIdxRef = useRef(0);
  const langModeRef = useRef<"any" | "uk-fast">("any");
  langModeRef.current = langMode;

  const duplexActiveRef = useRef(false);
  const micMutedRef = useRef(false);
  const speakingRef = useRef(false);
  const thinkingRef = useRef(false);
  const mutedRef = useRef(false);
  const interruptedRef = useRef(false);
  const activeSpokenRef = useRef("");
  const lastSpokenEndedAtRef = useRef(0);
  const messagesRef = useRef<ChatTurn[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  mutedRef.current = muted;
  micMutedRef.current = micMuted;
  messagesRef.current = messages;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    transcriptEndRef.current?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  }, [messages, interimText]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (speakingRef.current || thinkingRef.current)) {
        hardStopAudio(duplexActiveRef.current ? "Listening, go ahead..." : "Stopped speaking.");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopDuplexCall();
      activeAbortRef.current?.abort();
      stopAllSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncSpeakingState(next: boolean) {
    if (speakingRef.current && !next) {
      lastSpokenEndedAtRef.current = Date.now();
    }
    speakingRef.current = next;
    setSpeaking(next);
    micMonitorRef.current?.setAgentSpeaking(next);
    if (!next) setSpeechLevel(0);
  }

  function hardStopAudio(statusMessage = "Paused speech. Ready whenever you are.") {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    speechCtrlRef.current?.stop();
    speechCtrlRef.current = null;
    stopAllSpeech();
    thinkingRef.current = false;
    setThinking(false);
    syncSpeakingState(false);
    setReplyText(statusMessage);
  }

  function appendTurn(turnRole: "user" | "assistant", text: string) {
    const entry: ChatTurn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: turnRole,
      text,
    };
    const next = [...messagesRef.current.slice(-9), entry];
    messagesRef.current = next;
    setMessages(next);
  }

  function interruptForBargeIn() {
    if (!speakingRef.current && !thinkingRef.current) return;
    interruptedRef.current = true;
    hardStopAudio("Listening, go ahead...");
  }

  async function askArchivist(message: string, detectedLanguage?: string) {
    const trimmed = message.trim();
    if (!trimmed) return;

    if (isHaltCommand(trimmed) && (speakingRef.current || thinkingRef.current)) {
      hardStopAudio(duplexActiveRef.current ? "Paused. Go ahead whenever you're ready." : "Stopped speaking.");
      return;
    }

    const wasInterrupted = interruptedRef.current;
    interruptedRef.current = false;

    activeAbortRef.current?.abort();
    const turnAbort = new AbortController();
    activeAbortRef.current = turnAbort;

    stopAllSpeech();
    speechCtrlRef.current = null;
    syncSpeakingState(false);

    thinkingRef.current = true;
    setThinking(true);
    setExpanded(true);
    setInput("");
    setInterimText("");

    const priorHistory = messagesRef.current.slice(-8).map((m) => ({
      role: m.role,
      content: m.text,
    }));
    appendTurn("user", trimmed);

    try {
      const res = await fetch("/api/voice/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: turnAbort.signal,
        body: JSON.stringify({
          message: trimmed,
          role,
          currentPostcode,
          indoorTempC,
          indoorRhPct,
          detectedLanguage,
          history: priorHistory,
          interrupted: wasInterrupted,
          selectedProperty: selectedProperty
            ? {
                label: selectedProperty.property.label,
                hauntScore: selectedProperty.vtt.hauntScore,
                epcBand: selectedProperty.property.currentBand,
                epcScore: selectedProperty.property.currentScore,
                walls: selectedProperty.property.walls,
                surfaceTempC: Number(selectedProperty.vtt.surfaceTempC.toFixed(1)),
                surfaceRhPct: Math.round(selectedProperty.vtt.surfaceRhPct),
                vttIndex: Number(selectedProperty.vtt.vttIndex.toFixed(2)),
              }
            : undefined,
          liveContext: {
            country: postcode?.country,
            adminWard: postcode?.adminWard,
            imdDecile: postcode?.imdDecile,
            imdScaleName: postcode?.imdScaleName,
            nhsHealthBoard: postcode?.nhsHealthBoard,
            outdoorTempC: weather?.current.tempC,
            outdoorRhPct: weather?.current.rhPct,
            no2UgM3: ukContext?.airQuality.no2UgM3 ?? null,
            pm25UgM3: ukContext?.airQuality.pm25UgM3 ?? null,
            floodsLabel: ukContext?.floods.severityLabel,
            cleanEnergyPct: ukContext?.grid.cleanEnergyPct ?? null,
          },
        }),
      });

      if (turnAbort.signal.aborted) return;

      const json = (await res.json()) as {
        reply?: string;
        action?: VoiceAction | null;
        lang?: string;
        error?: string;
      };

      const nextReply =
        json.reply ??
        (res.status === 429
          ? "Give me a brief breath, companion, then ask again."
          : "Done. Tell me which street, wall, or question you'd like next.");
      activeSpokenRef.current = nextReply;
      setReplyText(nextReply);
      appendTurn("assistant", nextReply);

      if (json.action) {
        onAction(json.action);
      }

      thinkingRef.current = false;
      setThinking(false);

      if (!mutedRef.current && !turnAbort.signal.aborted) {
        speechCtrlRef.current = await speakWithLipSync(
          nextReply,
          {
            onLevel: setSpeechLevel,
            onStart: () => syncSpeakingState(true),
            onEnd: () => syncSpeakingState(false),
          },
          { role, lang: json.lang, signal: turnAbort.signal },
        );
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return;
      }
      const errMsg = "Voice connection blinked. Try typing below or tapping a prompt.";
      setReplyText(errMsg);
      appendTurn("assistant", errMsg);
    } finally {
      if (activeAbortRef.current === turnAbort) {
        activeAbortRef.current = null;
      }
      thinkingRef.current = false;
      setThinking(false);
    }
  }

  function flushPendingRecognitionTurn() {
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    const text = pendingUtteranceRef.current.trim();
    pendingUtteranceRef.current = "";
    setInterimText("");
    if (text && duplexActiveRef.current && !micMutedRef.current) {
      if (isHaltCommand(text)) {
        hardStopAudio("Paused. Go ahead whenever you're ready.");
        return;
      }
      const recentEchoWindow =
        speakingRef.current || Date.now() - lastSpokenEndedAtRef.current < 800;
      if (recentEchoWindow && isLikelySelfEcho(text, activeSpokenRef.current, true)) {
        return;
      }
      void askArchivist(text);
    }
  }

  function startDuplexSpeechRecognition(): boolean {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) return false;

    try {
      const rec = new SR();
      rec.lang =
        typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-GB";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      processedResultIdxRef.current = 0;

      rec.onresult = (ev) => {
        if (!duplexActiveRef.current || micMutedRef.current) return;
        let interim = "";
        let finalizedDelta = "";
        const startIdx = ev.resultIndex ?? processedResultIdxRef.current;

        for (let i = startIdx; i < ev.results.length; i++) {
          const resItem = ev.results[i];
          const textChunk = resItem?.[0]?.transcript?.trim() ?? "";
          if (!textChunk) continue;
          if (resItem.isFinal) {
            finalizedDelta += (finalizedDelta ? " " : "") + textChunk;
            processedResultIdxRef.current = i + 1;
          } else {
            interim += (interim ? " " : "") + textChunk;
          }
        }

        const combinedCheck = [finalizedDelta, interim].filter(Boolean).join(" ").trim();
        if (!combinedCheck) return;

        // Instant zero-latency halt on unambiguous halt cues while assistant is speaking;
        // defer ambiguous openers ("wait", "hold on") until finalized so "Wait, what about Cardiff?" is never dropped.
        const unambiguousInterimHalt =
          Boolean(finalizedDelta) ||
          /^(?:stop|pause|quiet|be quiet|cancel|ruko|bas|para|detente|arrête|arrete|stopp)\b/i.test(
            combinedCheck,
          );
        if (
          unambiguousInterimHalt &&
          isHaltCommand(combinedCheck) &&
          (speakingRef.current || thinkingRef.current)
        ) {
          pendingUtteranceRef.current = "";
          hasLiveInterimRef.current = false;
          setInterimText("");
          hardStopAudio("Paused. Go ahead whenever you're ready.");
          return;
        }

        // Suppress laptop speaker self-echo (both single-word and multi-word) within 800ms tail
        const inEchoWindow =
          speakingRef.current || Date.now() - lastSpokenEndedAtRef.current < 800;
        if (inEchoWindow && isLikelySelfEcho(combinedCheck, activeSpokenRef.current, true)) {
          return;
        }

        // Require >=4 non-echo characters before interrupting so stray clicks never cut off speech
        if (combinedCheck.length >= 4 && (speakingRef.current || thinkingRef.current)) {
          interruptForBargeIn();
        }

        if (finalizedDelta) {
          pendingUtteranceRef.current = `${pendingUtteranceRef.current} ${finalizedDelta}`.trim();
        }

        hasLiveInterimRef.current = interim.length > 0;
        const displayInterim = [pendingUtteranceRef.current, interim].filter(Boolean).join(" ").trim();
        setInterimText(displayInterim);

        // Cancel pending flush timer whenever speaker is still mid-clause in interim text,
        // and use adaptive pause tolerance so natural mid-thought pauses never chop sentences.
        if (turnTimerRef.current !== null) {
          window.clearTimeout(turnTimerRef.current);
          turnTimerRef.current = null;
        }
        if (pendingUtteranceRef.current && !hasLiveInterimRef.current) {
          const pauseMs = computeAdaptivePauseMs(pendingUtteranceRef.current);
          turnTimerRef.current = window.setTimeout(flushPendingRecognitionTurn, pauseMs);
        }
      };

      rec.onerror = () => {
        // Restart handled cleanly by onend when duplex remains active
      };

      rec.onend = () => {
        if (!duplexActiveRef.current) return;
        processedResultIdxRef.current = 0;
        window.setTimeout(() => {
          if (duplexActiveRef.current) {
            try {
              rec.start();
            } catch {
              // Ignore rapid restart guard
            }
          }
        }, 120);
      };

      recognitionRef.current = rec;
      rec.start();
      return true;
    } catch {
      return false;
    }
  }

  function startWhisperVadRecorder(stream: MediaStream) {
    if (
      typeof MediaRecorder === "undefined" ||
      duplexRecRef.current?.state === "recording" ||
      micMutedRef.current
    ) {
      return;
    }
    try {
      const rec = new MediaRecorder(stream);
      duplexChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) duplexChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        if (!duplexActiveRef.current || micMutedRef.current || duplexChunksRef.current.length === 0) {
          duplexChunksRef.current = [];
          return;
        }
        const blob = new Blob(duplexChunksRef.current, { type: "audio/webm" });
        duplexChunksRef.current = [];
        if (blob.size < 1200) return;

        const fd = new FormData();
        fd.append("audio", blob, "duplex-turn.webm");
        thinkingRef.current = true;
        setThinking(true);
        try {
          const res = await fetch("/api/voice/transcribe", { method: "POST", body: fd });
          const json = (await res.json()) as { text?: string; language?: string };
          const spoken = json.text?.trim() ?? "";
          if (spoken && duplexActiveRef.current && !micMutedRef.current) {
            if (isHaltCommand(spoken) && (speakingRef.current || thinkingRef.current)) {
              hardStopAudio("Paused. Go ahead whenever you're ready.");
            } else if (!isLikelySelfEcho(spoken, activeSpokenRef.current, true)) {
              await askArchivist(spoken, json.language);
            }
          }
        } catch {
          // Wait quietly for next spoken phrase
        } finally {
          if (!speakingRef.current) {
            thinkingRef.current = false;
            setThinking(false);
          }
        }
      };
      duplexRecRef.current = rec;
      rec.start();
    } catch {
      // Recorder unsupported
    }
  }

  function stopDuplexCall() {
    duplexActiveRef.current = false;
    micMutedRef.current = false;
    setDuplexActive(false);
    setMicMuted(false);
    setListening(false);
    setInterimText("");
    pendingUtteranceRef.current = "";
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;

    if (duplexRecRef.current && duplexRecRef.current.state !== "inactive") {
      try {
        duplexRecRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    duplexRecRef.current = null;

    micMonitorRef.current?.stop();
    micMonitorRef.current = null;
    setMicLevel(0);
  }

  async function toggleDuplexCall() {
    if (duplexActiveRef.current) {
      stopDuplexCall();
      hardStopAudio("Live call ended. Tap Live Call anytime to chat again.");
      return;
    }

    if (listening) {
      mediaRecRef.current?.stop();
      setListening(false);
    }

    setExpanded(true);
    duplexActiveRef.current = true;
    micMutedRef.current = false;
    setDuplexActive(true);
    setMicMuted(false);
    setListening(true);

    const canUseWhisperMic =
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof MediaRecorder !== "undefined";

    // In "any" language mode, route live speech through Groq Whisper (99+ languages auto-recognised)
    // whenever MediaRecorder is available. In "uk-fast" mode, use instant browser SpeechRecognition.
    let hasContinuousSr = false;
    if (langModeRef.current === "uk-fast" || !canUseWhisperMic) {
      try {
        hasContinuousSr = startDuplexSpeechRecognition();
      } catch {
        hasContinuousSr = false;
      }
    }

    if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function") {
      try {
        const monitor = await createMicMonitor(
          {
            onMicLevel: (lvl) => setMicLevel(lvl),
            onBargeIn: () => interruptForBargeIn(),
            onSpeechStart: () => {
              if (!hasContinuousSr && duplexActiveRef.current && !speakingRef.current) {
                startWhisperVadRecorder(monitor.stream);
              }
            },
            onTurnSilence: () => {
              if (!hasContinuousSr && duplexRecRef.current?.state === "recording") {
                duplexRecRef.current.stop();
              } else if (
                hasContinuousSr &&
                pendingUtteranceRef.current.trim() &&
                !hasLiveInterimRef.current
              ) {
                flushPendingRecognitionTurn();
              }
            },
          },
          // Gentle 1150ms post-speech pause tolerance so natural thinking breaths never cut off speech
          { bargeInHoldMs: 220, endOfTurnSilenceMs: 1150 },
        );
        if (!duplexActiveRef.current) {
          monitor.stop();
          return;
        }
        micMonitorRef.current = monitor;
        monitor.setAgentSpeaking(speakingRef.current);
      } catch {
        if (!hasContinuousSr) {
          stopDuplexCall();
          setReplyText("Microphone permission was blocked. Type a message below to chat.");
          return;
        }
      }
    } else if (!hasContinuousSr) {
      stopDuplexCall();
      setReplyText("Live microphone isn't available here. Type a message below.");
      return;
    }

    const greeting = `Good evening, friend. I'm the Archivist, stitched together to watch over ${currentPostcode} with you. Speak in any language, pause whenever you like, and ask about cold walls or simply say hello.`;
    activeSpokenRef.current = greeting;
    setReplyText(greeting);
    appendTurn("assistant", greeting);

    if (!mutedRef.current && duplexActiveRef.current) {
      const greetAbort = new AbortController();
      activeAbortRef.current = greetAbort;
      speechCtrlRef.current = await speakWithLipSync(
        greeting,
        {
          onLevel: setSpeechLevel,
          onStart: () => syncSpeakingState(true),
          onEnd: () => syncSpeakingState(false),
        },
        { role, signal: greetAbort.signal },
      );
    }
  }

  async function toggleMic() {
    // Inside a live full-duplex call, the Mic button cleanly mutes/unmutes your mic (never ends the call)
    if (duplexActiveRef.current) {
      const nextMuted = !micMutedRef.current;
      micMutedRef.current = nextMuted;
      setMicMuted(nextMuted);
      micMonitorRef.current?.setMicMuted(nextMuted);
      if (nextMuted) {
        pendingUtteranceRef.current = "";
        setInterimText("");
      }
      return;
    }

    if (listening) {
      mediaRecRef.current?.stop();
      setListening(false);
      return;
    }

    setExpanded(true);
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (SR && langModeRef.current === "uk-fast") {
      try {
        const rec = new SR();
        rec.lang =
          typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-GB";
        rec.continuous = false;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        setListening(true);
        rec.onresult = (ev) => {
          const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
          setListening(false);
          if (transcript.trim()) {
            void askArchivist(transcript);
          }
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
        return;
      } catch {
        setListening(false);
      }
    }

    if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        chunksRef.current = [];
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        rec.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const fd = new FormData();
          fd.append("audio", blob, "speech.webm");
          setThinking(true);
          try {
            const res = await fetch("/api/voice/transcribe", { method: "POST", body: fd });
            const json = (await res.json()) as { text?: string; language?: string };
            if (json.text?.trim()) {
              await askArchivist(json.text, json.language);
            } else {
              setReplyText("I didn't catch that clearly. Type your request or tap a quick prompt.");
            }
          } catch {
            setReplyText("Microphone transcription unavailable right now. Try typing below.");
          } finally {
            setThinking(false);
          }
        };
        mediaRecRef.current = rec;
        setListening(true);
        rec.start();
        window.setTimeout(() => {
          if (rec.state === "recording") rec.stop();
          setListening(false);
        }, 12000);
      } catch {
        setReplyText("Microphone permission was denied. Type your question anytime below.");
        setListening(false);
      }
    } else {
      setReplyText("Microphone unsupported in this browser. Type a question below instead.");
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void askArchivist(input);
  }

  const compactStatusLine = interimText
    ? `Hearing: ${interimText}`
    : thinking
      ? "Thinking..."
      : speaking
        ? "Speaking · tap Stop or interrupt"
        : duplexActive
          ? micMuted
            ? "Live Call · Mic muted"
            : "Live Call · Hands-free listening"
          : replyText;

  return (
    <div
      data-testid="voice-concierge-dock"
      className="kiro-glass no-print relative z-30 mx-3 mb-3 flex max-h-[min(74vh,460px)] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl shadow-[0_14px_38px_rgba(6,4,14,0.88)] sm:absolute sm:right-28 sm:bottom-3 sm:left-auto sm:mx-0 sm:mb-0 sm:w-[19rem] xl:w-[21.5rem] 2xl:w-[23.5rem]"
    >
      {/* Compact Header Bar: strictly max 2 shrink-0 right controls so Stop / End / Title NEVER overlap */}
      <div className="flex items-center justify-between gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <ArchivistPortrait
            variant="creature"
            compact
            state={mascotState}
            hauntScore={hauntScore}
            speaking={speaking}
            speechLevel={speechLevel}
            className="h-10 w-10 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F2E9D8]">
              <span className="font-display truncate">Ask the Archivist</span>
              {duplexActive && (
                <span
                  aria-label="Live call active"
                  className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#7EB66A]"
                />
              )}
              {!duplexActive && speaking && (
                <span
                  aria-label="Archivist speaking"
                  className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#E87A2E]"
                />
              )}
            </div>
            <p className="truncate text-[11px] text-[#C9BEA8]">{compactStatusLine}</p>
          </div>
          {expanded ? (
            <CaretDown size={15} weight="bold" className="shrink-0 text-[#C9BEA8]" />
          ) : (
            <CaretUp size={15} weight="bold" className="shrink-0 text-[#C9BEA8]" />
          )}
        </button>

        {/* Dedicated shrink-0 right action group: 2 controls max, zero text collision */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!expanded && (speaking || thinking) && !duplexActive && (
            <button
              type="button"
              onClick={() => hardStopAudio("Stopped speaking.")}
              data-testid="voice-stop-btn"
              aria-label="Stop Archivist speaking immediately"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#F08CA2]/65 bg-[#B83B56]/30 px-2.5 py-2 text-[11px] font-bold text-[#FFE0E8] transition hover:bg-[#B83B56]/45"
            >
              <StopCircle size={15} weight="fill" className="shrink-0" />
              <span>Stop</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleDuplexCall()}
            data-testid="voice-duplex-btn"
            aria-label={duplexActive ? "End live voice call" : "Start live full-duplex call with the Archivist"}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
              duplexActive
                ? "bg-[#B83B56] text-[#F2E9D8] hover:bg-[#C94865]"
                : "border border-[#D9641A]/55 bg-[#D9641A]/20 text-[#FFD8B0] hover:bg-[#D9641A]/32"
            }`}
          >
            {duplexActive ? (
              <PhoneDisconnect size={15} weight="duotone" className="shrink-0" />
            ) : (
              <PhoneCall size={15} weight="duotone" className="shrink-0" />
            )}
            <span className="hidden sm:inline">{duplexActive ? "End" : "Live Call"}</span>
          </button>

          {(duplexActive || (!speaking && !thinking) || expanded) && (
            <button
              type="button"
              onClick={() => void toggleMic()}
              data-testid="voice-mic-btn"
              aria-label={
                duplexActive
                  ? micMuted
                    ? "Unmute microphone"
                    : "Mute microphone"
                  : listening
                    ? "Stop listening"
                    : "Talk to the Archivist by voice"
              }
              className={`shrink-0 rounded-xl p-2 transition ${
                (duplexActive && micMuted) || (listening && !duplexActive)
                  ? "bg-[#B83B56] text-[#F2E9D8]"
                  : duplexActive
                    ? "border border-[#4A7C59]/70 bg-[#4A7C59]/28 text-[#CBEBC0] hover:bg-[#4A7C59]/40"
                    : "bg-[#6D4EC2] text-[#F2E9D8] hover:bg-[#7E5BEF]"
              }`}
            >
              {(duplexActive && micMuted) || (listening && !duplexActive) ? (
                <MicrophoneSlash size={16} weight="duotone" />
              ) : (
                <Microphone size={16} weight="duotone" />
              )}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="flex flex-1 flex-col space-y-2.5 overflow-y-auto border-t border-[#F2E9D8]/16 p-3">
          {/* Dedicated Live Call / Playback Status Rail with non-overlapping Stop & Speaker Mute */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 px-2.5 py-2 text-xs text-[#F2E9D8]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {duplexActive && (
                <div className="flex shrink-0 items-end gap-0.5" aria-hidden="true">
                  {[0.4, 0.8, 1, 0.7, 0.5].map((m, idx) => {
                    const activeLvl = speaking ? speechLevel : micMuted ? 0 : micLevel;
                    return (
                      <span
                        key={idx}
                        className={`w-1 rounded-full transition-all duration-75 ${
                          speaking ? "bg-[#E87A2E]" : micMuted ? "bg-[#C9BEA8]/35" : "bg-[#7EB66A]"
                        }`}
                        style={{
                          height: `${Math.max(5, Math.round(5 + activeLvl * 14 * m))}px`,
                        }}
                      />
                    );
                  })}
                </div>
              )}
              <p className="truncate text-[11px] text-[#C9BEA8]">
                {thinking
                  ? "Thinking..."
                  : duplexActive
                    ? speaking
                      ? "Speaking: interrupt naturally or press Stop"
                      : micMuted
                        ? "Mic muted: tap mic to speak"
                        : "Hands-free live call listening"
                    : speaking
                      ? "Archivist speaking (press Stop or Esc)"
                      : replyText}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLangMode((m) => (m === "any" ? "uk-fast" : "any"))}
                data-testid="voice-lang-toggle"
                aria-pressed={langMode === "any"}
                title={
                  langMode === "any"
                    ? "Recognise any language via Whisper"
                    : "Fast browser live captions (device language)"
                }
                className="shrink-0 rounded-lg border border-[#F2E9D8]/22 bg-[#1A1326] px-2 py-1 text-[10px] font-bold text-[#BFB0E8] hover:border-[#E87A2E] hover:text-[#F2E9D8]"
              >
                {langMode === "any" ? "Any Lang" : "Fast SR"}
              </button>

              {(speaking || thinking) && (
                <button
                  type="button"
                  onClick={() =>
                    hardStopAudio(duplexActiveRef.current ? "Listening, go ahead..." : "Stopped speaking.")
                  }
                  data-testid="voice-stop-btn"
                  aria-label="Stop Archivist speaking immediately"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#F08CA2]/65 bg-[#B83B56]/30 px-2 py-1 text-[10.5px] font-bold text-[#FFE0E8] transition hover:bg-[#B83B56]/45"
                >
                  <StopCircle size={13} weight="fill" className="shrink-0" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!muted) {
                    stopAllSpeech();
                    syncSpeakingState(false);
                  }
                  setMuted((m) => !m);
                }}
                aria-label={muted ? "Unmute Archivist voice" : "Mute Archivist voice"}
                className="shrink-0 rounded p-1 text-[#C9BEA8] hover:text-[#F2E9D8]"
              >
                {muted ? <SpeakerSlash size={15} weight="duotone" /> : <SpeakerHigh size={15} weight="duotone" />}
              </button>
            </div>
          </div>

          {/* Multi-turn conversation log */}
          {(messages.length > 0 || interimText) && (
            <div
              role="log"
              aria-live="polite"
              aria-label="Conversation with the Archivist"
              data-testid="voice-transcript"
              className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-[#F2E9D8]/16 bg-[#0E0A16]/92 p-2 text-[11px]"
            >
              {messages.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-lg px-2 py-1 leading-snug ${
                    turn.role === "user"
                      ? "ml-6 bg-[#6D4EC2]/25 text-[#F2E9D8]"
                      : "mr-6 border border-[#F2E9D8]/16 bg-[#1A1326] text-[#EADFC9]"
                  }`}
                >
                  <span className="mr-1 font-bold text-[#E87A2E]">
                    {turn.role === "user" ? "You:" : "Archivist:"}
                  </span>
                  {turn.text}
                </div>
              ))}
              {interimText && (
                <div className="ml-6 rounded-lg border border-dashed border-[#7EB66A]/50 bg-[#7EB66A]/10 px-2 py-1 italic text-[#CBEBC0]">
                  Hearing: {interimText}...
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>
          )}

          {/* Quick prompts */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void askArchivist(chip)}
                className="rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/80 px-2.5 py-1 text-[10px] font-medium text-[#C9BEA8] transition hover:border-[#E87A2E]/65 hover:text-[#F2E9D8]"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in any language, or 'What is your name?'"
              aria-label="Ask the Archivist a question"
              data-testid="voice-text-input"
              className="w-full rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/90 px-2.5 py-1.5 text-xs text-[#F2E9D8] placeholder:text-[#C9BEA8]/75"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              aria-label="Send message to the Archivist"
              className="shrink-0 rounded-lg bg-[#D9641A] p-2 text-[#120D1A] hover:bg-[#E87A2E] disabled:opacity-45"
            >
              <PaperPlaneTilt size={15} weight="fill" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
