'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { usePortalUser } from '@/hooks/usePortalUser';
import { logout } from '@/utils/auth';

type SessionRecord = {
  sessionId: string;
  doctorId: string;
  doctorName?: string;
  patientId: string;
  doctorLanguage: string;
  patientLanguage: string;
  startTime?: string;
  endTime?: string;
  lastInteractionAt?: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const ACK_STORAGE_KEY = 'patient_session_acknowledged';

function formatTimestamp(value?: string) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function PatientPortalPage() {
  const router = useRouter();
  const { user, hydrated } = usePortalUser('patient');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [error, setError] = useState('');
  const [acknowledgedSessions, setAcknowledgedSessions] = useState<string[]>([]);
  const [joinSessionId, setJoinSessionId] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = JSON.parse(localStorage.getItem(ACK_STORAGE_KEY) || '[]');
      if (Array.isArray(stored)) {
        setAcknowledgedSessions(stored);
      }
    } catch {
      setAcknowledgedSessions([]);
    }
  }, []);

  const patientIdentifiers = useMemo(() => {
    const values = [user?.email?.toLowerCase(), user?.sub].filter(Boolean) as string[];
    return Array.from(new Set(values));
  }, [user?.email, user?.sub]);

  const fetchSessions = useCallback(async () => {
    if (!patientIdentifiers.length) return;
    try {
      setLoadingSessions(true);
      setError('');
      const combined: Record<string, SessionRecord> = {};
      for (const candidate of patientIdentifiers) {
        const query = new URLSearchParams({ patientId: candidate }).toString();
        const response = await fetch(`${API_BASE}/sessions?${query}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.message || 'Unable to load sessions');
        }
        const normalized: SessionRecord[] = Array.isArray(data) ? data : [];
        normalized.forEach((session) => {
          combined[session.sessionId] = session;
        });
      }
      const merged = Object.values(combined);
      const sorted = merged.sort((a, b) => {
        const getTime = (record: SessionRecord) => {
          const source = record.lastInteractionAt || record.startTime;
          return source ? new Date(source).getTime() : 0;
        };
        return getTime(b) - getTime(a);
      });
      setSessions(sorted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch sessions');
    } finally {
      setLoadingSessions(false);
    }
  }, [patientIdentifiers]);

  useEffect(() => {
    if (!patientIdentifiers.length) return;
    fetchSessions();
  }, [patientIdentifiers, fetchSessions]);

  const pendingRequests = useMemo(
    () =>
      sessions.filter(
        (session) => !acknowledgedSessions.includes(session.sessionId) && !session.endTime,
      ),
    [sessions, acknowledgedSessions],
  );

  const stats = useMemo(() => {
    const active = sessions.filter((session) => !session.endTime).length;
    const completed = sessions.length - active;
    const languages = new Set(sessions.map((session) => session.patientLanguage));
    return { active, completed, languages: languages.size };
  }, [sessions]);

  const handleAcceptRequest = (sessionId: string, options?: { openSession?: boolean }) => {
    setAcknowledgedSessions((prev) => {
      if (prev.includes(sessionId)) {
        return prev;
      }
      const updated = [...prev, sessionId];
      if (typeof window !== 'undefined') {
        localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(updated));
      }
      return updated;
    });
    if (options?.openSession) {
      router.push(`/session/${sessionId}`);
    }
  };

  const handleJoinSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = joinSessionId.trim();
    if (!trimmed) {
      setJoinError('Enter the session ID your doctor shared.');
      return;
    }
    try {
      setJoining(true);
      setJoinError('');
      const response = await fetch(`${API_BASE}/sessions/${trimmed}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.detail || 'Unable to find that session.');
      }
      handleAcceptRequest(data.sessionId, { openSession: true });
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join session right now.');
    } finally {
      setJoining(false);
    }
  };

  if (!hydrated || !user) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-slate-400 text-sm">Validating your credentials…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white px-6 py-10">
      <div className="max-w-6xl mx-auto space-y-10">
        <header className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-indigo-200">Patient portal</p>
            <h1 className="text-4xl font-semibold leading-tight">Hello, {user.name || 'there'}</h1>
            <p className="text-slate-400 mt-2">
              Review your interpreter sessions, revisit transcripts, and ask follow-up questions anytime.
            </p>
          </div>
          <button
            onClick={logout}
            className="self-start rounded-full border border-slate-800 bg-slate-900/80 px-5 py-2 text-sm font-medium text-white hover:border-indigo-400 hover:text-indigo-200"
          >
            Sign out
          </button>
        </header>

        <section className="rounded-3xl border border-slate-800 bg-slate-950/70 p-6 shadow-lg shadow-black/20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Invitation</p>
              <h2 className="mt-2 text-2xl font-semibold text-white">Join with a session ID</h2>
              <p className="text-sm text-slate-400">
                Paste the code your doctor shared to jump straight into the interpreter room.
              </p>
            </div>
          </div>
          <form className="mt-6 flex flex-col gap-3 sm:flex-row" onSubmit={handleJoinSession}>
            <input
              type="text"
              value={joinSessionId}
              onChange={(event) => setJoinSessionId(event.target.value)}
              placeholder="e.g. sess_a1b2c3"
              className="flex-1 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-white focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={joining}
              className="rounded-2xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/40 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {joining ? 'Checking…' : 'Join session'}
            </button>
          </form>
          {joinError && (
            <p className="mt-3 text-sm text-red-300">
              {joinError}
            </p>
          )}
        </section>

        {pendingRequests.length > 0 && (
          <section className="rounded-3xl border border-indigo-500/40 bg-indigo-950/40 p-6 shadow-lg shadow-indigo-900/40">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Session requests</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">Your doctor is ready to connect</h2>
                <p className="text-sm text-indigo-100/80">
                  Accept a request to move it into your visit history and join the interpreter space.
                </p>
              </div>
              <span className="rounded-full bg-indigo-500/30 px-4 py-1 text-sm font-semibold text-indigo-100">
                {pendingRequests.length} pending
              </span>
            </div>
            <div className="mt-6 space-y-4">
              {pendingRequests.map((session) => (
                <div
                  key={session.sessionId}
                  className="rounded-2xl border border-indigo-500/30 bg-slate-950/60 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.4em] text-indigo-200">Session ID</p>
                      <p className="text-lg font-semibold text-white">{session.sessionId}</p>
                      <p className="text-sm text-slate-300">
                        Doctor: <span className="text-white">{session.doctorName || session.doctorId || '—'}</span>
                      </p>
                    </div>
                    <div className="text-right text-sm text-slate-300">
                      <p>Languages: {session.patientLanguage} ↔ {session.doctorLanguage}</p>
                      <p>Requested: {formatTimestamp(session.startTime)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleAcceptRequest(session.sessionId)}
                      className="rounded-2xl border border-indigo-400/60 px-4 py-2 text-sm font-medium text-indigo-100 hover:border-indigo-200 hover:text-white"
                    >
                      I’m ready
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAcceptRequest(session.sessionId, { openSession: true })}
                      className="rounded-2xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
                    >
                      Accept & open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Active</p>
            <p className="mt-3 text-3xl font-semibold">{stats.active}</p>
            <p className="text-sm text-slate-400">Sessions currently open</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Completed</p>
            <p className="mt-3 text-3xl font-semibold">{stats.completed}</p>
            <p className="text-sm text-slate-400">Visits in your history</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Languages</p>
            <p className="mt-3 text-3xl font-semibold">{stats.languages}</p>
            <p className="text-sm text-slate-400">Languages we translate</p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">My visits</h2>
              <button
                onClick={fetchSessions}
                className="text-sm text-indigo-300 hover:text-white transition"
                disabled={loadingSessions}
              >
                Refresh
              </button>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-600/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {loadingSessions ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-slate-500 text-sm">
                Loading your sessions…
              </div>
            ) : sessions.length ? (
              <div className="space-y-3">
                {sessions.map((session) => {
                  const active = !session.endTime;
                  return (
                    <div
                      key={session.sessionId}
                      className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 shadow-lg shadow-slate-950/30"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Session</p>
                          <p className="text-lg font-semibold text-white">{session.sessionId}</p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            active ? 'bg-indigo-500/20 text-indigo-200' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {active ? 'In progress' : 'Completed'}
                        </span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm text-slate-300">
                        <p>
                          <span className="text-slate-500">Doctor:</span> {session.doctorName || session.doctorId || '—'}
                        </p>
                        <p>
                          <span className="text-slate-500">Languages:</span> {session.patientLanguage} ↔{' '}
                          {session.doctorLanguage}
                        </p>
                        <p>
                          <span className="text-slate-500">Started:</span> {formatTimestamp(session.startTime)}
                        </p>
                        <p>
                          <span className="text-slate-500">Last update:</span>{' '}
                          {formatTimestamp(session.lastInteractionAt || session.endTime)}
                        </p>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-3">
                        <Link
                          href={`/session/${session.sessionId}`}
                          className="flex-1 min-w-[160px] text-center rounded-2xl bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
                        >
                          View transcript
                        </Link>
                        <button
                          type="button"
                          onClick={() => router.push(`/session/${session.sessionId}/insights`)}
                          className="flex-1 min-w-[160px] rounded-2xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-indigo-500 hover:text-white"
                        >
                          Explain this visit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-slate-400">
                No interpreter sessions yet. Your doctor will send an invitation link when ready.
              </div>
            )}
          </div>

          <aside className="rounded-3xl border border-slate-800 bg-slate-950/70 p-6 shadow-lg shadow-black/30">
            <h2 className="text-xl font-semibold">Need clarity?</h2>
            <p className="text-sm text-slate-400 mt-2">
              Use “Explain this visit” on any session to open a full summary with follow-up questions powered by our interpreter AI.
            </p>
          </aside>
        </section>
      </div>
    </div>
  );
}
