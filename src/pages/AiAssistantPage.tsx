import React, { useEffect, useRef, useState } from 'react';
import { Bot, ExternalLink, Languages, Loader2, Mic, Send, Square, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, useWatch24 } from '../context/Watch24Context';
import type { ChatResponsePayload } from '../types/watch24';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  structured?: ChatResponsePayload;
  translated?: {
    language: string;
    retrievedFacts: string[];
    aiExplanation: string;
  };
  createdAt: string;
}

const SUGGESTED_QUESTIONS = [
  'Summarize the latest earthquake and natural disaster alerts worldwide',
  'What major political and economic developments are happening across Latin America and Africa?',
  'Explain recent global technology and semiconductor developments',
  'Compare regional events across Asia and Europe today',
];

const MAX_RECORDING_SECONDS = 60;

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function formatTimer(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const AiAssistantPage: React.FC = () => {
  const { pushToast, preferredLanguage, setPreferredLanguage } = useWatch24();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [translatingTurnId, setTranslatingTurnId] = useState<string | null>(null);

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelledRef = useRef(false);

  const cleanupMediaResources = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
      cleanupMediaResources();
    };
  }, []);

  const sendMessage = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
    };
    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = turns.slice(-6).map((t) => ({
        role: t.role,
        text: t.role === 'user' ? t.text || '' : t.structured?.aiExplanation || '',
      }));

      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: q,
          history: historyPayload,
          language: preferredLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Assistant request failed');

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          structured: data as ChatResponsePayload,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reach Watch24 AI Assistant', 'error');
    } finally {
      setLoading(false);
    }
  };

  const runBrowserSpeechFallback = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      pushToast('Microphone transcription is unavailable right now. Please type your question.', 'info');
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    };

    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onstart = () => setRecording(true);
    recognition.onend = () => setRecording(false);
    recognition.onerror = () => {
      setRecording(false);
      pushToast('Voice input cancelled or microphone permission denied', 'info');
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    recognition.start();
  };

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanupMediaResources();
      setRecording(false);
      setRecordSeconds(0);
    }
  };

  const startRecording = async () => {
    if (transcribing || loading) return;

    if (recording) {
      stopRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      runBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = pickSupportedAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      cancelledRef.current = false;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        cleanupMediaResources();
        setRecording(false);
        setRecordSeconds(0);

        if (wasCancelled || audioBlob.size < 256) {
          if (!wasCancelled) {
            pushToast('No speech audio detected. Try speaking closer to your microphone.', 'info');
          }
          return;
        }

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const resp = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType }),
          });
          const data = (await resp.json()) as { text?: string; error?: string };

          if (!resp.ok) {
            throw new Error(data.error || 'Voice transcription failed');
          }

          const transcript = (data.text || '').trim();
          if (!transcript) {
            pushToast('Could not detect clear speech in that recording.', 'info');
            return;
          }
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          pushToast('Voice transcribed into prompt', 'success');
        } catch (err) {
          pushToast(
            err instanceof Error ? err.message : 'Unable to transcribe audio recording',
            'error'
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            stopRecording(false);
            return MAX_RECORDING_SECONDS;
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      cleanupMediaResources();
      setRecording(false);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        pushToast('Microphone permission denied. Please allow mic access in browser settings.', 'error');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        pushToast('No microphone device found on this device.', 'error');
      } else {
        pushToast('Unable to start microphone capture in this browser.', 'error');
      }
    }
  };

  const handleTranslateTurn = async (turn: ChatTurn) => {
    if (!turn.structured || translatingTurnId) return;
    if (turn.translated?.language === preferredLanguage) {
      setTurns((prev) =>
        prev.map((t) => (t.id === turn.id ? { ...t, translated: undefined } : t))
      );
      return;
    }
    setTranslatingTurnId(turn.id);
    try {
      const facts = turn.structured.retrievedFacts || [];
      const payload = [turn.structured.aiExplanation, ...facts];
      const resp = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: payload, targetLanguage: preferredLanguage }),
      });
      const data = (await resp.json()) as { translations?: string[]; error?: string };
      if (!resp.ok || !Array.isArray(data.translations)) {
        throw new Error(data.error || 'Unable to translate response');
      }
      const [translatedExplanation, ...translatedFacts] = data.translations;
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turn.id
            ? {
                ...t,
                translated: {
                  language: preferredLanguage,
                  aiExplanation: translatedExplanation || turn.structured!.aiExplanation,
                  retrievedFacts: facts.map((orig, idx) => translatedFacts[idx] || orig),
                },
              }
            : t
        )
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to translate message', 'error');
    } finally {
      setTranslatingTurnId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Watch24 Intelligence Assistant
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Ask questions by typing or voice mic, grounded in Watch24’s live global feeds and disaster alerts.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-200 shrink-0">
          <Languages className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="text-slate-500 dark:text-slate-400">Reply Language:</span>
          <select
            aria-label="Assistant reply language"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="bg-transparent font-medium focus:outline-none cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-white dark:bg-[#111827]">
                {lang}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Suggested Questions: horizontal scroll on mobile, wrap cleanly on desktop */}
      <div className="flex sm:flex-wrap gap-2 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1 sm:mx-0 sm:px-0">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            disabled={loading}
            className="shrink-0 w-[250px] sm:w-auto text-left px-3 py-2 sm:py-1.5 text-xs font-medium bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Viewport */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[380px] sm:min-h-[480px] max-h-[66vh] sm:max-h-[650px]">
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          {turns.length === 0 ? (
            <div className="py-10 sm:py-12 text-center space-y-2">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                <Bot className="w-6 h-6" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Ready to assist with global events
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Tap the microphone to ask by voice, or type any global event question. Responses cite live Watch24 feeds.
              </p>
            </div>
          ) : (
            turns.map((turn) =>
              turn.role === 'user' ? (
                <div key={turn.id} className="flex justify-end">
                  <div className="bg-blue-600 text-white px-3.5 sm:px-4 py-2.5 rounded-xl max-w-[88%] sm:max-w-xl text-sm">
                    {turn.text}
                  </div>
                </div>
              ) : (
                <div
                  key={turn.id}
                  className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3 max-w-3xl"
                >
                  {(turn.translated?.retrievedFacts ?? turn.structured?.retrievedFacts ?? []).length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mb-1.5">
                        Retrieved Facts from Watch24 Live Feeds
                      </div>
                      <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-800 dark:text-slate-200">
                        {(turn.translated?.retrievedFacts ?? turn.structured?.retrievedFacts ?? []).map(
                          (fact, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {fact}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Context &amp; Explanation
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTranslateTurn(turn)}
                        disabled={translatingTurnId === turn.id}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        <Languages className="w-3 h-3" />
                        {translatingTurnId === turn.id
                          ? 'Translating...'
                          : turn.translated?.language === preferredLanguage
                          ? 'Show Original'
                          : `Translate (${preferredLanguage})`}
                      </button>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                      {turn.translated?.aiExplanation || turn.structured?.aiExplanation}
                    </p>
                  </div>

                  {turn.structured?.citations && turn.structured.citations.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                        Cited Original Sources
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {turn.structured.citations.map((cit, idx) => (
                          <a
                            key={idx}
                            href={cit.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-blue-600 dark:text-blue-400 hover:border-blue-500"
                          >
                            <span className="truncate max-w-[210px] sm:max-w-[240px]">
                              {cit.publisher}: {cit.title}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            )
          )}

          {loading && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Searching Watch24 feeds and preparing grounded briefing...
            </div>
          )}
        </div>

        {/* Live Recording Status Bar */}
        {recording && (
          <div className="px-3 py-2 border-t border-red-200 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/40 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span>Listening… {formatTimer(recordSeconds)} / 1:00</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 bg-white dark:bg-[#111827] hover:bg-red-50 cursor-pointer"
              >
                <X className="w-3 h-3" />
                Cancel
              </button>
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop & Transcribe
              </button>
            </div>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-2.5 sm:p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-slate-50/70 dark:bg-[#0B1120]"
        >
          <button
            type="button"
            onClick={startRecording}
            disabled={transcribing || loading}
            title={
              recording
                ? 'Stop recording and transcribe'
                : transcribing
                ? 'Transcribing voice...'
                : 'Speak your question (AI Voice Transcription)'
            }
            aria-label={recording ? 'Stop voice recording' : 'Start voice input'}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border cursor-pointer transition-colors shrink-0 ${
              recording
                ? 'bg-red-600 border-red-600 text-white'
                : transcribing
                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-600 dark:text-blue-300'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400'
            } disabled:opacity-60`}
          >
            {transcribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : recording ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              transcribing
                ? 'Transcribing your voice...'
                : 'Ask about global events, earthquakes, any country, or tech...'
            }
            className="flex-1 min-w-0 min-h-[44px] px-3 sm:px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />

          <button
            type="submit"
            disabled={loading || transcribing || !input.trim()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
