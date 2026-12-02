"use client";

import { FormEvent, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Mic, MicOff, Send, Volume2, VolumeX } from "lucide-react";
import { DeweyDoodle } from "@/components/DeweyDoodle";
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

const QUICK_PROMPTS = [
  "Drop temp to 14°C",
  "Build fix plan",
  "Take me to Manchester",
  "Start tour",
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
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
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [replyText, setReplyText] = useState(
    "Ask me to fly to any UK city, change heating temperature, or build a fix plan.",
  );

  const speechCtrlRef = useRef<SpeechController | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  async function askDewey(message: string) {
    const trimmed = message.trim();
    if (!trimmed) return;

    setThinking(true);
    setExpanded(true);
    setInput("");
    speechCtrlRef.current?.stop();

    try {
      const res = await fetch("/api/voice/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          role,
          currentPostcode,
          indoorTempC,
          indoorRhPct,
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
      const json = (await res.json()) as {
        reply?: string;
        action?: VoiceAction | null;
      };

      const nextReply = json.reply ?? "Done! Let me know what you want to check next.";
      setReplyText(nextReply);
      if (json.action) {
        onAction(json.action);
      }

      if (!muted) {
        speechCtrlRef.current = await speakWithLipSync(
          nextReply,
          {
            onLevel: setSpeechLevel,
            onStart: () => setSpeaking(true),
            onEnd: () => {
              setSpeaking(false);
              setSpeechLevel(0);
            },
          },
          { role },
        );
      }
    } catch {
      setReplyText("I had trouble reaching the voice router. Try a quick command button below.");
    } finally {
      setThinking(false);
    }
  }

  async function toggleMic() {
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

    // Fallback: record audio -> POST /api/voice/transcribe (Groq Whisper)
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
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
      className="kiro-glass no-print relative z-30 mx-3 mb-3 rounded-2xl border-[#7B4DFF]/55 shadow-[0_12px_38px_rgba(12,6,28,0.85)] sm:fixed sm:bottom-11 sm:left-1/2 sm:right-auto sm:mx-0 sm:mb-0 sm:w-[22rem] sm:-translate-x-1/2"
    >
      {/* Always-visible compact Dewey header with live lip-syncing avatar */}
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
              {speaking && (
                <span className="rounded-full bg-[#7B4DFF]/30 px-1.5 py-0.5 text-[9px] text-[#C9B8FF]">
                  Speaking
                </span>
              )}
              {listening && (
                <span className="rounded-full bg-[#FF4D84]/25 px-1.5 py-0.5 text-[9px] text-[#FF8CB4]">
                  Listening
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#C9B8FF]">{replyText}</p>
          </div>
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#C9B8FF]" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#C9B8FF]" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleMic}
          data-testid="voice-mic-btn"
          aria-label={listening ? "Stop listening" : "Talk to Dewey by voice"}
          className={`rounded-xl p-2 transition ${
            listening
              ? "bg-[#FF4D84] text-[#F4EFE6]"
              : "bg-[#7B4DFF] text-[#F4EFE6] hover:bg-[#8E66FF]"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-2.5 border-t border-[#7B4DFF]/25 p-3">
          <div className="flex items-start justify-between gap-2 rounded-xl border border-[#7B4DFF]/30 bg-[#0D0A14]/75 p-2.5 text-xs leading-relaxed text-[#F4EFE6]">
            <p className="flex-1">{thinking ? "Thinking..." : replyText}</p>
            <button
              type="button"
              onClick={() => {
                if (!muted) speechCtrlRef.current?.stop();
                setMuted((m) => !m);
              }}
              aria-label={muted ? "Unmute Dewey voice" : "Mute Dewey voice"}
              className="shrink-0 rounded p-1 text-[#C9B8FF] hover:text-[#F4EFE6]"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>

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
