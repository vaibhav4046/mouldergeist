"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DeweyDoodle } from "@/components/DeweyDoodle";
import { createMicMonitor, type MicMonitorController } from "@/lib/duplex-voice";
import { type SpeechController, speakWithLipSync } from "@/lib/speech-sync";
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
  "Drop temp to 14°C",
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
    "Ask me to fly to any UK city, change heating temperature, or start a live call.",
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
  const messagesRef = useRef<ChatTurn[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  mutedRef.current = muted;
  messagesRef.current = messages;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimText]);

  useEffect(() => {
    return () => {
      stopDuplexCall();
      activeAbortRef.current?.abort();
      speechCtrlRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncSpeakingState(next: boolean) {
    speakingRef.current = next;
    setSpeaking(next);
    micMonitorRef.current?.setAgentSpeaking(next);
    if (!next) setSpeechLevel(0);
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
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    speechCtrlRef.current?.stop();
    speechCtrlRef.current = null;
    thinkingRef.current = false;
    setThinking(false);
    syncSpeakingState(false);
    interruptedRef.current = true;
    setReplyText("Listening — go ahead...");
  }

  async function askDewey(message: string) {
    const trimmed = message.trim();
    if (!trimmed) return;

    const wasInterrupted = interruptedRef.current;
    interruptedRef.current = false;

    activeAbortRef.current?.abort();
    const turnAbort = new AbortController();
    activeAbortRef.current = turnAbort;

    speechCtrlRef.current?.stop();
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

      const nextReply = json.reply ?? "Done! Tell me what you'd like to look at next.";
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
      const errMsg = "I missed the voice server just then — try saying that again or tap a prompt.";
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
      void askDewey(text);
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
        // Auto-restart handled cleanly by onend when duplex remains active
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
          if (json.text?.trim() && duplexActiveRef.current) {
            await askDewey(json.text);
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
      activeAbortRef.current?.abort();
      speechCtrlRef.current?.stop();
      syncSpeakingState(false);
      setReplyText("Live call ended — click Live Call anytime to talk hands-free again.");
      return;
    }

    // Stop any single-shot recorder before opening live duplex call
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
          setReplyText("Microphone access was blocked — you can still chat cleanly below.");
          return;
        }
      }
    } else if (!hasContinuousSr) {
      stopDuplexCall();
      setReplyText("Live microphone isn't available here — type a message below to chat.");
      return;
    }

    const greeting = `Hey! I've got ${currentPostcode} loaded in 3D. Ask me anything or jump in whenever you want to fly somewhere else.`;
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
            void askDewey(transcript);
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
              await askDewey(json.text);
            } else {
              setReplyText("I did not catch that clearly — type your request or tap a quick command.");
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
    void askDewey(input);
  }

  return (
    <div
      data-testid="voice-concierge-dock"
      className="kiro-glass no-print relative z-30 mx-3 mb-3 rounded-2xl border-[#7B4DFF]/55 shadow-[0_12px_38px_rgba(12,6,28,0.85)] sm:fixed sm:bottom-11 sm:left-1/2 sm:right-auto sm:mx-0 sm:mb-0 sm:w-[24rem] sm:-translate-x-1/2"
    >
      {/* Always-visible compact Dewey header with live lip-syncing avatar + Duplex Call */}
      <div className="flex items-center justify-between gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="h-11 w-11 shrink-0 rounded-xl border border-[#7B4DFF]/55 bg-[#0D0A14]/85 p-0.5">
            <DeweyDoodle
              state={mascotState}
              hauntScore={hauntScore}
              speaking={speaking}
              speechLevel={speechLevel}
              className="h-full w-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4EFE6]">
              <span>Ask Dewey</span>
              {duplexActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#2DE2A0]/20 px-1.5 py-0.5 text-[9px] text-[#2DE2A0]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2DE2A0]" />
                  Live Call
                </span>
              )}
              {speaking && (
                <span className="rounded-full bg-[#7B4DFF]/30 px-1.5 py-0.5 text-[9px] text-[#C9B8FF]">
                  Speaking
                </span>
              )}
              {listening && !speaking && (
                <span className="rounded-full bg-[#FF4D84]/25 px-1.5 py-0.5 text-[9px] text-[#FF8CB4]">
                  Listening
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#C9B8FF]">
              {interimText ? `Hearing: ${interimText}` : replyText}
            </p>
          </div>
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#C9B8FF]" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#C9B8FF]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => void toggleDuplexCall()}
          data-testid="voice-duplex-btn"
          aria-label={duplexActive ? "End live voice call" : "Start live full-duplex call with Dewey"}
          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
            duplexActive
              ? "bg-[#FF4D84] text-[#F4EFE6] shadow-[0_0_16px_rgba(255,77,132,0.5)]"
              : "border border-[#2DE2A0]/45 bg-[#2DE2A0]/15 text-[#8CFFDA] hover:bg-[#2DE2A0]/25"
          }`}
        >
          {duplexActive ? <PhoneOff className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{duplexActive ? "End Call" : "Live Call"}</span>
        </button>

        <button
          type="button"
          onClick={() => void toggleMic()}
          data-testid="voice-mic-btn"
          aria-label={listening ? "Stop listening" : "Talk to Dewey by voice"}
          className={`rounded-xl p-2 transition ${
            listening && !duplexActive
              ? "bg-[#FF4D84] text-[#F4EFE6]"
              : "bg-[#7B4DFF] text-[#F4EFE6] hover:bg-[#8E66FF]"
          }`}
        >
          {listening && !duplexActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-2.5 border-t border-[#7B4DFF]/25 p-3">
          {/* Live Duplex Equalizer & Mute Control */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/75 px-2.5 py-2 text-xs text-[#F4EFE6]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {duplexActive ? (
                <div className="flex items-end gap-0.5" aria-hidden="true">
                  {[0.4, 0.8, 1, 0.7, 0.5].map((m, idx) => {
                    const activeLvl = speaking ? speechLevel : micLevel;
                    return (
                      <span
                        key={idx}
                        className={`w-1 rounded-full transition-all duration-75 ${
                          speaking ? "bg-[#9E63FF]" : "bg-[#2DE2A0]"
                        }`}
                        style={{
                          height: `${Math.max(5, Math.round(5 + activeLvl * 14 * m))}px`,
                        }}
                      />
                    );
                  })}
                </div>
              ) : null}
              <p className="truncate text-[11px] text-[#DDD5F5]">
                {thinking
                  ? "Thinking..."
                  : duplexActive
                    ? speaking
                      ? "Dewey speaking — interrupt anytime"
                      : "Full-duplex listening live"
                    : replyText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!muted) {
                  speechCtrlRef.current?.stop();
                  syncSpeakingState(false);
                }
                setMuted((m) => !m);
              }}
              aria-label={muted ? "Unmute Dewey voice" : "Mute Dewey voice"}
              className="shrink-0 rounded p-1 text-[#C9B8FF] hover:text-[#F4EFE6]"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Multi-Turn Live Conversation Transcript */}
          {(messages.length > 0 || interimText) && (
            <div
              data-testid="voice-transcript"
              className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-[#7B4DFF]/25 bg-[#0A0614]/85 p-2 text-[11px]"
            >
              {messages.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-lg px-2 py-1 leading-snug ${
                    turn.role === "user"
                      ? "ml-6 bg-[#7B4DFF]/25 text-[#F4EFE6]"
                      : "mr-6 border border-white/10 bg-[#140D26] text-[#D7CEFF]"
                  }`}
                >
                  <span className="mr-1 font-bold text-[#2DE2A0]">
                    {turn.role === "user" ? "You:" : "Dewey:"}
                  </span>
                  {turn.text}
                </div>
              ))}
              {interimText && (
                <div className="ml-6 rounded-lg border border-dashed border-[#2DE2A0]/45 bg-[#2DE2A0]/10 px-2 py-1 italic text-[#8CFFDA]">
                  Hearing: {interimText}...
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>
          )}

          {/* 1-tap voice/command prompt chips */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void askDewey(chip)}
                className="rounded-full border border-[#7B4DFF]/40 bg-[#0D0A14]/70 px-2.5 py-1 text-[10px] font-semibold text-[#C9B8FF] transition hover:border-[#FF7A1A] hover:text-[#F4EFE6]"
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
              placeholder="Ask e.g. 'Try 14 degrees'..."
              aria-label="Ask Dewey a question"
              data-testid="voice-text-input"
              className="w-full rounded-lg border border-[#7B4DFF]/35 bg-[#0D0A14]/85 px-2.5 py-1.5 text-xs text-[#F4EFE6] placeholder:text-[#C9B8FF]/50"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              aria-label="Send message to Dewey"
              className="rounded-lg bg-[#7B4DFF] p-2 text-[#F4EFE6] hover:bg-[#8E66FF] disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
