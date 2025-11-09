'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getUserInfo } from '@/utils/auth';

interface TranscriptEntry {
  speaker?: string;
  text?: string;
  translatedText?: string;
  timestamp?: string;
  targetLanguage?: string;
  sourceLanguage?: string;
  audioS3Uri?: string;
  audioBase64?: string;
}

interface SessionDetails {
  sessionId: string;
  patientId?: string;
  patientName?: string;
  doctorId?: string;
  doctorName?: string;
  doctorLanguage?: string;
  patientLanguage?: string;
  startTime?: string;
  lastInteractionAt?: string;
  endTime?: string;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const VOICE_PIPELINE_BASE =
  (process.env.NEXT_PUBLIC_VOICE_PIPELINE_URL || 'http://localhost:8080').replace(/\/$/, '');
const VOICE_PIPELINE_ENDPOINT = `${VOICE_PIPELINE_BASE}/translate-audio/json`;

export default function SessionPage() {
  const params = useParams();
  const sessionId = params?.sessionId as string;
  const [session, setSession] = useState<SessionDetails | null>(null);
  const [viewerRole, setViewerRole] = useState<'doctor' | 'patient' | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ending, setEnding] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [recordingSpeaker, setRecordingSpeaker] = useState<'doctor' | 'patient' | null>(null);
  const [voiceError, setVoiceError] = useState('');
  const [voiceBusy, setVoiceBusy] = useState(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingSpeakerRef = useRef<'doctor' | 'patient' | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);

  const doctorLanguage = session?.doctorLanguage || 'English';
  const patientLanguage = session?.patientLanguage || 'Spanish';
  const isClosed = Boolean(session?.endTime);

  useEffect(() => {
    const info = getUserInfo();
    setViewerRole(info?.userType ?? null);
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const [sessionRes, transcriptRes] = await Promise.all([
          fetch(`${API_BASE}/sessions/${sessionId}`),
          fetch(`${API_BASE}/sessions/${sessionId}/transcripts`),
        ]);
        const sessionData = await sessionRes.json();
        const transcriptData = await transcriptRes.json();
        if (!sessionRes.ok) {
          throw new Error(sessionData.detail || 'Unable to load session details');
        }
        if (!transcriptRes.ok) {
          throw new Error(transcriptData.detail || 'Unable to load transcripts');
        }
        setSession(sessionData);
        setTranscripts(transcriptData.transcripts || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load session');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${API_BASE}/sessions/${sessionId}/transcripts`);
        if (!response.ok) return;
        const data = await response.json();
        setTranscripts((prev) => mergeTranscripts(data.transcripts || [], prev));
      } catch (err) {
        console.warn('Transcript poll failed', err);
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [sessionId]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [transcripts]);

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const targetLanguageFor = (speaker: 'doctor' | 'patient') =>
    speaker === 'doctor' ? patientLanguage : doctorLanguage;

  const appendTranscriptFromPipeline = (
    speaker: 'doctor' | 'patient',
    payload: {
      speech?: Record<string, string>;
      translation?: Record<string, string>;
      audio?: Record<string, string>;
    },
  ) => {
    const entry: TranscriptEntry = {
      speaker: speaker === 'doctor' ? 'Doctor' : 'Patient',
      text:
        payload.speech?.transcriptText ||
        payload.speech?.transcript ||
        payload.speech?.text ||
        '',
      translatedText:
        payload.translation?.translatedText || payload.translation?.text || '',
      timestamp: new Date().toISOString(),
      targetLanguage: payload.translation?.language || targetLanguageFor(speaker),
      sourceLanguage: payload.speech?.languageCode || payload.speech?.language,
      audioS3Uri: payload.audio?.audioS3Uri,
      audioBase64: payload.audio?.audioBase64,
    };
    setTranscripts((prev) => [...prev, entry]);
  };

  const audioUrlFromEntry = (entry: TranscriptEntry) => {
    if (entry.audioS3Uri?.startsWith('s3://')) {
      const path = entry.audioS3Uri.replace('s3://', '');
      const [bucket, ...keyParts] = path.split('/');
      const key = keyParts.join('/');
      return `https://${bucket}.s3.amazonaws.com/${key}`;
    }
    if (entry.audioS3Uri) {
      return entry.audioS3Uri;
    }
    if (entry.audioBase64) {
      return `data:audio/mpeg;base64,${entry.audioBase64}`;
    }
    return undefined;
  };

  const sendAudioToPipeline = async (speaker: 'doctor' | 'patient', blob: Blob) => {
    if (!VOICE_PIPELINE_ENDPOINT) {
      throw new Error('Voice pipeline URL is not configured.');
    }
    const formData = new FormData();
    formData.append('file', blob, `${speaker}-${Date.now()}.webm`);
    formData.append('sessionId', sessionId);
    formData.append('speaker', speaker);
    formData.append('targetLanguage', targetLanguageFor(speaker));

    setVoiceBusy(true);
    setVoiceError('');
    try {
      const response = await fetch(VOICE_PIPELINE_ENDPOINT, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.detail || 'Translation failed.');
      }
      appendTranscriptFromPipeline(speaker, data);
    } finally {
      setVoiceBusy(false);
    }
  };

  const stopRecording = () => {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.stop();
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const startRecording = async (speaker: 'doctor' | 'patient') => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('This browser does not support audio recording.');
      return;
    }
    try {
      setVoiceError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recordingSpeakerRef.current = speaker;
      recordingChunksRef.current = [];
      setRecordingSpeaker(speaker);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        console.error('Recorder error', event);
        setVoiceError('Recording error. Please try again.');
      };

      recorder.onstop = async () => {
        const chunks = recordingChunksRef.current;
        const finalSpeaker = recordingSpeakerRef.current;
        recordingChunksRef.current = [];
        recordingSpeakerRef.current = null;
        setRecordingSpeaker(null);
        if (chunks.length === 0 || !finalSpeaker) {
          return;
        }
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        try {
          await sendAudioToPipeline(finalSpeaker, audioBlob);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to process audio.';
          setVoiceError(message);
        }
      };

      recorder.start();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Microphone access was denied or unavailable.';
      setVoiceError(message);
      setRecordingSpeaker(null);
    }
  };

  const handleSpeakerToggle = (speaker: 'doctor' | 'patient') => {
    if (isClosed) return;
    if (recordingSpeaker === speaker) {
      stopRecording();
    } else {
      if (recordingSpeaker) {
        stopRecording();
      }
      startRecording(speaker);
    }
  };

  const handleEndSession = async () => {
    if (!sessionId || !session || session.endTime) {
      return;
    }
    try {
      setEnding(true);
      setActionFeedback(null);
      const response = await fetch(`${API_BASE}/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endTime: new Date().toISOString() }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Unable to end session');
      }
      setSession(data);
      setActionFeedback({ type: 'success', message: 'Session ended successfully.' });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to end the session.',
      });
    } finally {
      setEnding(false);
    }
  };

  const speakerButtonLabel = (speaker: 'doctor' | 'patient') => {
    const base = speaker === 'doctor' ? `Doctor start (${doctorLanguage})` : `Patient start (${patientLanguage})`;
    if (recordingSpeaker === speaker) {
      return 'Recording… Click to stop';
    }
    return base;
  };

  const sessionMeta = useMemo(
    () => [
      { label: 'Doctor', value: session?.doctorName || session?.doctorId || '—' },
      { label: 'Patient', value: session?.patientName || session?.patientId || '—' },
      { label: 'Status', value: isClosed ? 'Closed' : 'Live', highlight: !isClosed },
      { label: 'Doctor language', value: doctorLanguage },
      { label: 'Patient language', value: patientLanguage },
      { label: 'Started', value: session?.startTime || '—' },
      { label: 'Last update', value: session?.lastInteractionAt || '—' },
      ...(session?.endTime ? [{ label: 'Ended', value: session.endTime }] : []),
    ],
    [session, doctorLanguage, patientLanguage, isClosed],
  );

  const renderBubble = (entry: TranscriptEntry, index: number) => {
    const isDoctor = entry.speaker?.toLowerCase() === 'doctor';
    const bubbleClasses = isDoctor
      ? 'bg-blue-600 text-white'
      : 'bg-emerald-500 text-white';
    const audioUrl = audioUrlFromEntry(entry);

    return (
      <div
        key={`${entry.timestamp}-${index}`}
        className={`max-w-lg rounded-2xl px-4 py-3 shadow ${isDoctor ? 'self-start' : 'self-end ml-auto'}`}
      >
        <div className={`text-xs font-semibold uppercase tracking-wide ${isDoctor ? 'text-blue-100' : 'text-emerald-100'}`}>
          {entry.speaker || 'Unknown'} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}
        </div>
        <div className={`mt-2 whitespace-pre-wrap rounded-xl px-4 py-3 ${bubbleClasses}`}>
          <p className="text-sm font-medium">{entry.text || 'No transcript text captured.'}</p>
          {entry.translatedText && (
            <p className="mt-2 text-xs font-semibold italic opacity-90">{entry.translatedText}</p>
          )}
          {audioUrl && (
            <audio controls className="mt-3 w-full">
              <source src={audioUrl} type="audio/mpeg" />
              Your browser does not support audio playback.
            </audio>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/60 bg-white/80 px-6 py-5 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">Session #{sessionId}</p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-900">
              {isClosed ? 'Session archived' : 'Session in progress'}
            </h1>
            <p className="text-sm text-slate-500">Patient: {session?.patientName || session?.patientId || '—'}</p>
            {isClosed && session?.endTime && (
              <p className="text-xs text-red-500">Closed at {new Date(session.endTime).toLocaleString()}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {isClosed && viewerRole === 'patient' && (
              <Link
                href={`/session/${sessionId}/insights`}
                className="rounded-2xl border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
              >
                View summary
              </Link>
            )}
            <button
              onClick={handleEndSession}
              disabled={ending || isClosed}
              className="rounded-2xl bg-red-600 px-5 py-2 text-sm font-semibold text-white shadow hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {ending ? 'Ending session…' : isClosed ? 'Session ended' : 'End session'}
            </button>
          </div>
        </header>

        {actionFeedback && (
          <div
            className={`rounded-3xl border px-4 py-3 text-sm ${
              actionFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-600'
            }`}
          >
            {actionFeedback.message}
          </div>
        )}

        {voiceError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {voiceError}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow">
            Loading session…
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center text-red-700 shadow">
            {error}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px,1fr]">
            <aside className="space-y-5">
              <div className="rounded-3xl border border-white/60 bg-white/90 p-5 shadow-sm">
                <label className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">
                  Patient’s language
                </label>
                <select
                  className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-800 shadow-inner"
                  value={patientLanguage}
                  disabled
                >
                  <option>{patientLanguage}</option>
                </select>
              </div>

              <div className="rounded-3xl border border-white/60 bg-white/90 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">
                  Who is speaking?
                </p>
                <div className="mt-4 space-y-3">
                  {viewerRole !== 'patient' && (
                    <button
                      onClick={() => handleSpeakerToggle('doctor')}
                      disabled={isClosed || voiceBusy}
                      className={`w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow transition ${
                        recordingSpeaker === 'doctor'
                          ? 'bg-blue-800'
                          : 'bg-blue-600 hover:bg-blue-500'
                      } disabled:cursor-not-allowed disabled:opacity-70`}
                    >
                      {speakerButtonLabel('doctor')}
                    </button>
                  )}
                  {viewerRole !== 'doctor' && (
                    <button
                      onClick={() => handleSpeakerToggle('patient')}
                      disabled={isClosed || voiceBusy}
                      className={`w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow transition ${
                        recordingSpeaker === 'patient'
                          ? 'bg-emerald-800'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      } disabled:cursor-not-allowed disabled:opacity-70`}
                    >
                      {speakerButtonLabel('patient')}
                    </button>
                  )}
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Press once to start capturing audio, again to stop and translate.
                </p>
              </div>

              <div className="rounded-3xl border border-white/60 bg-white/90 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">Session info</p>
                <dl className="mt-4 space-y-2 text-sm text-slate-700">
                  {sessionMeta.map((row) => (
                    <div key={row.label} className="flex justify-between gap-3">
                      <dt className="font-semibold text-slate-500">{row.label}</dt>
                      <dd className={row.highlight ? 'font-semibold text-emerald-600' : 'text-slate-900'}>
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </aside>

            <section className="rounded-3xl border border-white/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">Session chat</p>
                  <p className="text-sm text-slate-400">Live transcription + translation</p>
                </div>
                {voiceBusy && (
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-indigo-500">
                    Processing audio…
                  </span>
                )}
              </div>
              <div ref={chatRef} className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-6 py-6">
                {transcripts.length ? (
                  transcripts.map((entry, index) => renderBubble(entry, index))
                ) : (
                  <p className="text-sm text-slate-400">No transcript entries yet.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

const buildTranscriptKey = (entry: TranscriptEntry) =>
  `${entry.timestamp || ''}|${entry.speaker || ''}|${entry.text || ''}`;

const mergeTranscripts = (incoming: TranscriptEntry[], existing: TranscriptEntry[]) => {
  const existingMap = new Map<string, TranscriptEntry>();
  existing.forEach((entry) => {
    const key = buildTranscriptKey(entry);
    existingMap.set(key, entry);
  });

  return incoming.map((entry) => {
    const key = buildTranscriptKey(entry);
    const previous = existingMap.get(key);
    if (!previous) {
      return entry;
    }
    if ((!entry.audioBase64 && !entry.audioS3Uri) && (previous.audioBase64 || previous.audioS3Uri)) {
      return { ...entry, audioBase64: previous.audioBase64, audioS3Uri: previous.audioS3Uri };
    }
    if (!entry.audioBase64 && previous.audioBase64) {
      return { ...entry, audioBase64: previous.audioBase64 };
    }
    return entry;
  });
};
