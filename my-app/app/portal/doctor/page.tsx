'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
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

type CreateSessionForm = {
  patientId: string;
  doctorLanguage: string;
  patientLanguage: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'ar', label: 'Arabic' },
  { value: 'hi', label: 'Hindi' },
  { value: 'zh', label: 'Chinese' },
];

function formatTimestamp(value?: string) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function DoctorPortalPage() {
  const { user, hydrated } = usePortalUser('doctor');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [formState, setFormState] = useState<CreateSessionForm>({
    patientId: '',
    doctorLanguage: 'en',
    patientLanguage: 'es',
  });
  const [creatingSession, setCreatingSession] = useState(false);

  const identifier = user?.sub || user?.email || '';

  const fetchSessions = useCallback(async () => {
    if (!identifier) return;
    try {
      setLoadingSessions(true);
      setError('');
      const query = new URLSearchParams({ doctorId: identifier }).toString();
      const response = await fetch(`${API_BASE}/sessions?${query}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Unable to load sessions');
      }
      const normalized: SessionRecord[] = Array.isArray(data) ? data : [];
      const sorted = [...normalized].sort((a, b) => {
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
  }, [identifier]);

  useEffect(() => {
    if (!identifier) return;
    fetchSessions();
  }, [identifier, fetchSessions]);

  const activeSessions = useMemo(
    () => sessions.filter((session) => !session.endTime),
    [sessions],
  );

  const stats = useMemo(() => {
    const active = activeSessions.length;
    const languages = new Set(
      sessions.map((session) => `${session.doctorLanguage}-${session.patientLanguage}`),
    );
    return {
      total: sessions.length,
      active,
      languages: languages.size,
    };
  }, [sessions, activeSessions.length]);

  const handleFormChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    if (!formState.patientId.trim()) {
      setError('Provide the patient identifier to start a session.');
      return;
    }
    try {
      setCreatingSession(true);
      setFlash('');
      setError('');
      const payload = {
        doctorId: user.sub,
        doctorName: user.name || user.email || 'Doctor',
        patientId: formState.patientId.trim(),
        doctorLanguage: formState.doctorLanguage,
        patientLanguage: formState.patientLanguage,
      };
      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Unable to create session');
      }
      await fetchSessions();
      setFormState({
        patientId: '',
        doctorLanguage: formState.doctorLanguage,
        patientLanguage: formState.patientLanguage,
      });
      setFlash('Session created. Share the session ID with your patient to join.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create a session');
    } finally {
      setCreatingSession(false);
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
            <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Doctor portal</p>
            <h1 className="text-4xl font-semibold leading-tight">Welcome back, {user.name || 'Doctor'}</h1>
            <p className="text-slate-400 mt-2">
              Launch live translation sessions, review transcripts, and keep every consultation in sync.
            </p>
          </div>
          <button
            onClick={logout}
            className="self-start rounded-full border border-slate-800 bg-slate-900/80 px-5 py-2 text-sm font-medium text-white hover:border-indigo-400 hover:text-indigo-200"
          >
            Sign out
          </button>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Active</p>
            <p className="mt-3 text-3xl font-semibold">{stats.active}</p>
            <p className="text-sm text-slate-400">Sessions currently recording</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Total</p>
            <p className="mt-3 text-3xl font-semibold">{stats.total}</p>
            <p className="text-sm text-slate-400">Sessions logged in your account</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Languages</p>
            <p className="mt-3 text-3xl font-semibold">{stats.languages}</p>
            <p className="text-sm text-slate-400">Language pairs supported</p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Active sessions</h2>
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

            {flash && (
              <div className="rounded-2xl border border-emerald-600/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                {flash}
              </div>
            )}

            {loadingSessions ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-slate-500 text-sm">
                Loading your sessions…
              </div>
            ) : activeSessions.length ? (
              <div className="space-y-3">
                {activeSessions.map((session) => {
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
                        <span className="rounded-full px-3 py-1 text-xs font-semibold bg-emerald-500/20 text-emerald-200">
                          Active
                        </span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm text-slate-300">
                        <p>
                          <span className="text-slate-500">Patient ID:</span> {session.patientId || '—'}
                        </p>
                        <p>
                          <span className="text-slate-500">Languages:</span> {session.doctorLanguage} →{' '}
                          {session.patientLanguage}
                        </p>
                        <p>
                          <span className="text-slate-500">Started:</span> {formatTimestamp(session.startTime)}
                        </p>
                        <p>
                          <span className="text-slate-500">Last activity:</span>{' '}
                          {formatTimestamp(session.lastInteractionAt || session.endTime)}
                        </p>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-3">
                        <Link
                          href={`/session/${session.sessionId}`}
                          className="flex-1 min-w-[160px] text-center rounded-2xl bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
                        >
                          Open workspace
                        </Link>
                        <button
                          type="button"
                          className="flex-1 min-w-[160px] rounded-2xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-indigo-500 hover:text-white"
                          onClick={() => navigator.clipboard.writeText(session.sessionId)}
                        >
                          Copy session ID
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-slate-400">
                No active sessions right now. Start one to begin live translation.
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-950/70 p-6 shadow-lg shadow-black/30">
            <h2 className="text-xl font-semibold">Start a new session</h2>
            <p className="text-sm text-slate-400 mt-2">
              Enter the patient identifier and default languages to spin up a new interpreter room.
            </p>
            <form className="mt-6 space-y-4" onSubmit={handleCreateSession}>
              <div>
                <label className="text-xs uppercase tracking-[0.4em] text-slate-500">Patient ID</label>
                <input
                  type="text"
                  name="patientId"
                  value={formState.patientId}
                  onChange={handleFormChange}
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-white focus:border-indigo-400 focus:outline-none"
                  placeholder="patient@example.com"
                  required
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-[0.4em] text-slate-500">Doctor language</label>
                <select
                  name="doctorLanguage"
                  value={formState.doctorLanguage}
                  onChange={handleFormChange}
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-white focus:border-indigo-400 focus:outline-none"
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value} className="text-slate-900">
                      {language.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-[0.4em] text-slate-500">Patient language</label>
                <select
                  name="patientLanguage"
                  value={formState.patientLanguage}
                  onChange={handleFormChange}
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-white focus:border-indigo-400 focus:outline-none"
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value} className="text-slate-900">
                      {language.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingSession}
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-400 to-purple-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {creatingSession ? 'Creating session…' : 'Create session'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
