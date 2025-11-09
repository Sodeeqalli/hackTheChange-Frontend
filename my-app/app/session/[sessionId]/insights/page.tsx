'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';

type SessionDetails = {
  sessionId: string;
  doctorName?: string;
  doctorId?: string;
  patientName?: string;
  patientId?: string;
  doctorLanguage?: string;
  patientLanguage?: string;
  startTime?: string;
  lastInteractionAt?: string;
};

type ChatMessage = {
  role: 'patient' | 'assistant';
  content: string;
  timestamp: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const DEFAULT_SUMMARY_PROMPT =
  'Explain this visit in approachable language, summarize what the doctor said, and list next steps for the patient.';

export default function SessionInsightsPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params?.sessionId as string;

  const [session, setSession] = useState<SessionDetails | null>(null);
  const [summary, setSummary] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  useEffect(() => {
    if (!sessionId) return;
    const loadSession = async () => {
      try {
        const response = await fetch(`${API_BASE}/sessions/${sessionId}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.message || 'Unable to load session');
        }
        setSession(data);
      } catch (err) {
        console.error(err);
      }
    };
    loadSession();
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    const fetchSummary = async () => {
      try {
        setSummaryLoading(true);
        setSummaryError('');
        const response = await fetch(`${API_BASE}/sessions/${sessionId}/insights`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: DEFAULT_SUMMARY_PROMPT }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.message || 'Unable to generate summary');
        }
        setSummary(formatSummary(data.answer || ''));
      } catch (err) {
        setSummaryError(err instanceof Error ? err.message : 'Unable to generate summary.');
      } finally {
        setSummaryLoading(false);
      }
    };
    fetchSummary();
  }, [sessionId]);

  const handleAskQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    const question = chatInput.trim();
    setChatError('');
    setChatLoading(true);
    setChatInput('');
    setChatLog((prev) => [
      ...prev,
      { role: 'patient', content: question, timestamp: new Date().toISOString() },
    ]);
    try {
      const response = await fetch(`${API_BASE}/sessions/${sessionId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Interpreter could not answer right now.');
      }
      setChatLog((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer || 'No response provided.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to ask follow-up question.');
    } finally {
      setChatLoading(false);
    }
  };

  const sessionHeader = useMemo(() => {
    if (!session) return null;
    return (
      <>
        <p className="text-sm text-slate-500">
          Doctor: {session.doctorName || session.doctorId || '—'} · Patient:{' '}
          {session.patientName || session.patientId || '—'}
        </p>
        <p className="text-xs text-slate-400">
          Languages: {session.patientLanguage || '—'} ↔ {session.doctorLanguage || '—'}
        </p>
        <p className="text-xs text-slate-400">
          Updated:{' '}
          {session.lastInteractionAt
            ? new Date(session.lastInteractionAt).toLocaleString()
            : '—'}
        </p>
      </>
    );
  }, [session]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/60 bg-white/80 px-6 py-5 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
              Session #{sessionId}
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-900">Visit summary</h1>
            {sessionHeader}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => router.push('/portal/patient')}
              className="rounded-2xl border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:text-slate-900"
            >
              Back to portal
            </button>
            <Link
              href={`/session/${sessionId}`}
              className="rounded-2xl border border-indigo-500 px-4 py-2 text-sm text-indigo-600 hover:text-white hover:bg-indigo-500"
            >
              Open transcript
            </Link>
          </div>
        </header>

        <section className="rounded-3xl border border-white/70 bg-white p-6 shadow">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Interpreter summary</h2>
              <p className="text-sm text-slate-500">
                Generated with the same AI assistant that powers your session.
              </p>
            </div>
            <button
              onClick={() => {
                setSummary('');
                setSummaryError('');
                setSummaryLoading(true);
                fetch(`${API_BASE}/sessions/${sessionId}/insights`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ question: DEFAULT_SUMMARY_PROMPT }),
                })
                  .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
                  .then(({ ok, data }) => {
                    if (!ok) throw new Error(data?.message || 'Unable to refresh summary');
                    setSummary(formatSummary(data.answer || ''));
                  })
                  .catch((err) => {
                    setSummaryError(err instanceof Error ? err.message : 'Unable to refresh summary');
                  })
                  .finally(() => setSummaryLoading(false));
              }}
              className="rounded-2xl border border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-slate-500 hover:border-slate-400"
              disabled={summaryLoading}
            >
              {summaryLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          <div className="mt-4">
            {summaryLoading ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-500">
                Generating summary…
              </div>
            ) : summaryError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                {summaryError}
              </div>
            ) : (
              <pre className="whitespace-pre-wrap rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-800">
                {summary || 'No summary available yet.'}
              </pre>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-white/70 bg-white p-6 shadow space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Have more questions?</h2>
            <p className="text-sm text-slate-500">
              Ask the interpreter for clarification or next steps. Responses focus on what the doctor
              already shared during this session.
            </p>
          </div>

          <div className="space-y-3 max-h-[360px] overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
            {chatLog.length ? (
              chatLog.map((message, idx) => (
                <div key={`${message.timestamp}-${idx}`}>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                    {message.role === 'patient' ? 'You' : 'Interpreter'} ·{' '}
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-800">{message.content}</p>
                </div>
              ))
            ) : (
              <p className="text-slate-500">Ask your first follow-up question above.</p>
            )}
          </div>

          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleAskQuestion}>
            <input
              type="text"
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="e.g. What should I do before my next appointment?"
              className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="rounded-2xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {chatLoading ? 'Asking…' : 'Ask interpreter'}
            </button>
          </form>
          {chatError && (
            <p className="text-sm text-red-500">
              {chatError}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function formatSummary(raw: string) {
  if (!raw) return '';
  const parts = raw.split(/\n{2,}/).filter(Boolean);
  const filtered = parts.filter(
    (block) => !block.trim().toLowerCase().startsWith('user query:'),
  );
  return filtered.join('\n\n');
}
