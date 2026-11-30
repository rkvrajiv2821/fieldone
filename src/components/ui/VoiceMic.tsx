"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Loader2 } from "lucide-react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Native Android speech plugin (only present inside the APK)
const NativeSpeech = registerPlugin<any>("SpeechRecognition");

const LANGS = [
  { code: "en-IN", short: "EN" },
  { code: "ta-IN", short: "தமிழ்" },
];

/** Append dictated text to whatever is already in the box. */
export const appendText = (prev: string | undefined, add: string) =>
  [(prev || "").trim(), add.trim()].filter(Boolean).join(" ");

/**
 * Voice-to-text button. Works in Chrome (Web Speech API) and inside the Android
 * app (native recognizer). English + Tamil. Free, no API key.
 */
export function VoiceMic({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState(LANGS[0].code);
  const recRef = useRef<any>(null);

  useEffect(() => {
    const w = window as any;
    setSupported(Capacitor.isNativePlatform() || !!(w.SpeechRecognition || w.webkitSpeechRecognition));
    try {
      const saved = localStorage.getItem("voiceLang");
      if (saved && LANGS.some((l) => l.code === saved)) setLang(saved);
    } catch { /* ignore */ }
  }, []);

  if (!supported) return null;

  const toggleLang = () => {
    const next = lang === LANGS[0].code ? LANGS[1].code : LANGS[0].code;
    setLang(next);
    try { localStorage.setItem("voiceLang", next); } catch { /* ignore */ }
  };

  const startNative = async () => {
    try {
      const { available } = await NativeSpeech.available();
      if (!available) { toast.error("Voice typing is not available on this phone. Use the keyboard mic."); return; }
      const perm = await NativeSpeech.requestPermissions();
      if (perm.speechRecognition !== "granted") { toast.error("Microphone permission is needed for voice typing."); return; }
      setListening(true);
      const res = await NativeSpeech.start({ language: lang, maxResults: 1, prompt: "Speak now", popup: true });
      const text = res?.matches?.[0];
      if (text) onText(text);
    } catch {
      /* cancelled or nothing heard: stay silent */
    } finally {
      setListening(false);
    }
  };

  const startWeb = () => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      const text = e.results?.[0]?.[0]?.transcript;
      if (text) onText(text);
    };
    rec.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        toast.error("Microphone permission is blocked for this site.");
    };
    rec.onend = () => { setListening(false); recRef.current = null; };
    recRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  };

  const onMic = () => {
    if (listening) { recRef.current?.stop?.(); return; }
    if (Capacitor.isNativePlatform()) startNative(); else startWeb();
  };

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <button type="button" onClick={toggleLang} disabled={listening}
        title="Voice language"
        className="px-1.5 py-0.5 text-[10px] font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50">
        {LANGS.find((l) => l.code === lang)?.short}
      </button>
      <button type="button" onClick={onMic} title={listening ? "Listening..." : "Speak to type"}
        className={cn(
          "p-1.5 rounded-full transition-colors",
          listening ? "bg-red-100 text-red-600 animate-pulse" : "bg-blue-50 text-blue-600 hover:bg-blue-100"
        )}>
        {listening ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
      </button>
    </span>
  );
}
