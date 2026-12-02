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
  createMicMonitor,
  isLikelySelfEcho,
  type MicMonitorController,
} from "@/lib/duplex-voice";
import {
  type SpeechController,
  speakWithLipSync,
  stopAllSpeech,
} from "@/lib/speech-sync";
import type { MascotState, PersonaRole, RadarProperty } from "@/lib/types";
import type { VoiceAction } from "@/lib/voice-intent";

interface VoiceConciergeDockProps {
  role: PersonaRole;
  currentPostcode: string;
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
  "Take me to Manchester",
  "Start tour",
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
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [replyText, setReplyText] = useState(
    "Ask about cold walls, jump UK cities, or start a live call.",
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
  const processedResultIdxRef = useRef(0);

  const duplexActiveRef = useRef(false);
  const speakingRef = useRef(false);
  const thinkingRef = useRef(false);
  const mutedRef = useRef(false);
  const interruptedRef = useRef(false);
  const activeSpokenRef = useRef("");
  const lastSpokenEndedAtRef = useRef(0);
  const messagesRef = useRef<ChatTurn[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  mutedRef.current = muted;
  messagesRef.current = messages;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimText]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (speakingRef.current || thinkingRef.current)) {
        hardStopAudio("Stopped speaking.");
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
    hardStopAudio("Listening — go ahead...");
  }

  async function askArchivist(message: string) {
    const trimmed = message.trim();
    if (!trimmed) return;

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
          history: priorHistory,
          interrupted: wasInterrupted,
          selectedProperty: selectedProperty
            ? {
                label: selectedProperty.property.label,
                hauntScore: selectedProperty.vtt.hauntScore,
                epcBand: selectedProperty.property.currentBand,
                walls: selectedProperty.property.walls,
              }
            : undefined,
        }),
      });

      if (turnAbort.signal.aborted) return;

      const json = (await res.json()) as {
        reply?: string;
        action?: VoiceAction | null;
      };

      const nextReply = json.reply ?? "Done! Tell me what street or check you'd like next.";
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
          { role, signal: turnAbort.signal },
        );
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        return;
      }
      const errMsg = "Voice connection blinked — try typing below or tapping a prompt.";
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
    if (text && duplexActiveRef.current) {
      const recentEchoWindow =
        speakingRef.current || Date.now() - lastSpokenEndedAtRef.current < 350;
      if (recentEchoWindow && isLikelySelfEcho(text, activeSpokenRef.current)) {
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
      rec.lang = "en-GB";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      processedResultIdxRef.current = 0;

      rec.onresult = (ev) => {
        if (!duplexActiveRef.current) return;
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

        // Suppress laptop speaker self-echo while still letting genuine user interruption through
        if (
          (speakingRef.current || Date.now() - lastSpokenEndedAtRef.current < 350) &&
          isLikelySelfEcho(combinedCheck, activeSpokenRef.current)
        ) {
          return;
        }

        if ((interim.length >= 2 || finalizedDelta.length >= 2) && (speakingRef.current || thinkingRef.current)) {
          interruptForBargeIn();
        }

        if (finalizedDelta) {
          pendingUtteranceRef.current = `${pendingUtteranceRef.current} ${finalizedDelta}`.trim();
        }

        const displayInterim = [pendingUtteranceRef.current, interim].filter(Boolean).join(" ").trim();
        setInterimText(displayInterim);

        if (pendingUtteranceRef.current) {
          if (turnTimerRef.current !== null) window.clearTimeout(turnTimerRef.current);
          turnTimerRef.current = window.setTimeout(flushPendingRecognitionTurn, 750);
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
    if (typeof MediaRecorder === "undefined" || duplexRecRef.current?.state === "recording") return;
    try {
      const rec = new MediaRecorder(stream);
      duplexChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) duplexChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        if (!duplexActiveRef.current || duplexChunksRef.current.length === 0) return;
        const blob = new Blob(duplexChunksRef.current, { type: "audio/webm" });
        duplexChunksRef.current = [];
        if (blob.size < 1200) return;

        const fd = new FormData();
        fd.append("audio", blob, "duplex-turn.webm");
        thinkingRef.current = true;
        setThinking(true);
        try {
          const res = await fetch("/api/voice/transcribe", { method: "POST", body: fd });
          const json = (await res.json()) as { text?: string };
          if (
            json.text?.trim() &&
            duplexActiveRef.current &&
            !isLikelySelfEcho(json.text, activeSpokenRef.current)
          ) {
            await askArchivist(json.text);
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
    setDuplexActive(false);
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
      hardStopAudio("Live call ended — tap Live Call anytime to chat again.");
      return;
    }

    if (listening) {
      mediaRecRef.current?.stop();
      setListening(false);
    }

    setExpanded(true);
    duplexActiveRef.current = true;
    setDuplexActive(true);
    setListening(true);

    let hasContinuousSr = false;
    try {
      hasContinuousSr = startDuplexSpeechRecognition();
    } catch {
      hasContinuousSr = false;
    }

    if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function") {
      try {
        const monitor = await createMicMonitor({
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
            } else if (hasContinuousSr && pendingUtteranceRef.current.trim()) {
              flushPendingRecognitionTurn();
            }
          },
        });
        if (!duplexActiveRef.current) {
          monitor.stop();
          return;
        }
        micMonitorRef.current = monitor;
        monitor.setAgentSpeaking(speakingRef.current);
      } catch {
        if (!hasContinuousSr) {
          stopDuplexCall();
          setReplyText("Microphone permission was blocked — type a message below to chat.");
          return;
        }
      }
    } else if (!hasContinuousSr) {
      stopDuplexCall();
      setReplyText("Live microphone isn't available here — type a message below.");
      return;
    }

    const greeting = `Hey! I've got ${currentPostcode} open on the real satellite atlas. Ask me why damp forms on a house, or tell me another postcode to visit.`;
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
    if (duplexActiveRef.current) {
      await toggleDuplexCall();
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

    if (SR) {
      try {
        const rec = new SR();
        rec.lang = "en-GB";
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
            const json = (await res.json()) as { text?: string };
            if (json.text?.trim()) {
              await askArchivist(json.text);
            } else {
              setReplyText("I didn't catch that clearly — type your request or tap a quick prompt.");
            }
          } catch {
            setReplyText("Microphone transcription unavailable right now — try typing below.");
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
        }, 4500);
      } catch {
        setReplyText("Microphone permission was denied — type your question anytime below.");
        setListening(false);
      }
    } else {
      setReplyText("Microphone unsupported in this browser — type a question below instead.");
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void askArchivist(input);
  }

  return (
    <div
      data-testid="voice-concierge-dock"
      className="kiro-glass no-print relative z-30 mx-3 mb-3 rounded-xl shadow-[0_14px_38px_rgba(6,4,14,0.88)] sm:absolute sm:bottom-3 sm:left-[calc(50%+68px)] sm:right-auto sm:mx-0 sm:mb-0 sm:w-[21rem] sm:-translate-x-1/2 2xl:left-1/2 2xl:w-[23rem]"
    >
      {/* Bookish compact bar with engraved Archivist portrait, Stop trigger, Live Call, and Mic */}
      <div className="flex items-center justify-between gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <ArchivistPortrait
            variant="creature"
            compact
            state={mascotState}
            hauntScore={hauntScore}
            speaking={speaking}
            speechLevel={speechLevel}
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F2E9D8]">
              <span className="font-display">Ask the Archivist</span>
              {duplexActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4A7C59]/25 px-1.5 py-0.5 text-[9px] text-[#CBEBC0]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7EB66A]" />
                  Live Call
                </span>
              )}
              {speaking && (
                <span className="rounded-full bg-[#D9641A]/25 px-1.5 py-0.5 text-[9px] text-[#FFB37A]">
                  Speaking
                </span>
              )}
              {listening && !speaking && (
                <span className="rounded-full bg-[#6D4EC2]/25 px-1.5 py-0.5 text-[9px] text-[#BFB0E8]">
                  Listening
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#C9BEA8]">
              {interimText ? `Hearing: ${interimText}` : replyText}
            </p>
          </div>
          {expanded ? (
            <CaretDown size={15} weight="bold" className="shrink-0 text-[#C9BEA8]" />
          ) : (
            <CaretUp size={15} weight="bold" className="shrink-0 text-[#C9BEA8]" />
          )}
        </button>

        {(speaking || thinking) && (
          <button
            type="button"
            onClick={() => hardStopAudio("Stopped speaking.")}
            data-testid="voice-stop-btn"
            aria-label="Stop Archivist speaking immediately"
            className="inline-flex items-center gap-1 rounded-xl border border-[#F08CA2]/60 bg-[#B83B56]/25 px-2.5 py-2 text-[11px] font-bold text-[#FFE0E8] hover:bg-[#B83B56]/40"
          >
            <StopCircle size={15} weight="fill" />
            <span>Stop</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void toggleDuplexCall()}
          data-testid="voice-duplex-btn"
          aria-label={duplexActive ? "End live voice call" : "Start live full-duplex call with the Archivist"}
          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
            duplexActive
              ? "bg-[#B83B56] text-[#F2E9D8]"
              : "border border-[#D9641A]/55 bg-[#D9641A]/20 text-[#FFD8B0] hover:bg-[#D9641A]/32"
          }`}
        >
          {duplexActive ? (
            <PhoneDisconnect size={15} weight="duotone" />
          ) : (
            <PhoneCall size={15} weight="duotone" />
          )}
          <span className="hidden sm:inline">{duplexActive ? "End" : "Live Call"}</span>
        </button>

        <button
          type="button"
          onClick={() => void toggleMic()}
          data-testid="voice-mic-btn"
          aria-label={listening ? "Stop listening" : "Talk to the Archivist by voice"}
          className={`rounded-xl p-2 transition ${
            listening && !duplexActive
              ? "bg-[#B83B56] text-[#F2E9D8]"
              : "bg-[#6D4EC2] text-[#F2E9D8] hover:bg-[#7E5BEF]"
          }`}
        >
          {listening && !duplexActive ? (
            <MicrophoneSlash size={16} weight="duotone" />
          ) : (
            <Microphone size={16} weight="duotone" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="space-y-2.5 border-t border-[#F2E9D8]/16 p-3">
          {/* Status bar + hard mute/stop control */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F2E9D8]/18 bg-[#120D1A]/85 px-2.5 py-2 text-xs text-[#F2E9D8]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {duplexActive && (
                <div className="flex items-end gap-0.5" aria-hidden="true">
                  {[0.4, 0.8, 1, 0.7, 0.5].map((m, idx) => {
                    const activeLvl = speaking ? speechLevel : micLevel;
                    return (
                      <span
                        key={idx}
                        className={`w-1 rounded-full transition-all duration-75 ${
                          speaking ? "bg-[#E87A2E]" : "bg-[#7EB66A]"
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
                      ? "Archivist speaking — interrupt or press Esc/Stop anytime"
                      : "Hands-free listening active"
                    : replyText}
              </p>
            </div>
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

          {/* Multi-turn conversation log */}
          {(messages.length > 0 || interimText) && (
            <div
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
              placeholder="Ask e.g. 'Why is my bedroom wall cold?'"
              aria-label="Ask the Archivist a question"
              data-testid="voice-text-input"
              className="w-full rounded-lg border border-[#F2E9D8]/22 bg-[#120D1A]/90 px-2.5 py-1.5 text-xs text-[#F2E9D8] placeholder:text-[#C9BEA8]/50"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              aria-label="Send message to the Archivist"
              className="rounded-lg bg-[#D9641A] p-2 text-[#120D1A] hover:bg-[#E87A2E] disabled:opacity-45"
            >
              <PaperPlaneTilt size={15} weight="fill" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
