'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getUserInfo } from '../../utils/auth';

type SessionRecord = {
  sessionId: string;
  doctorId?: string;
  doctorLanguage?: string;
  patientId?: string;
  patientLanguage?: string;
  startTime?: string;
  lastInteractionAt?: string;
  aiConversations?: Array<{
    question?: string;
    answer?: string;
    modelId?: string;
    timestamp?: string;
  }>;
};

type InsightResponse = {
  answer: string;
  modelId?: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

export default function DashboardPage() {
  const userInfo = getUserInfo();
  const [viewAs, setViewAs] = useState<'doctor' | 'patient'>(userInfo?.userType || 'doctor');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionResult, setActionResult] = useState<InsightResponse | null>(null);
  const [actionSessionId, setActionSessionId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSessions() {
      try {
        setLoading(true);
        setError('');
        const response = await fetch(`${API_BASE}/sessions`);
        if (!response.ok) {
          throw new Error('Unable to load sessions');
        }
        const data = await response.json();
        setSessions(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load sessions');
      } finally {
        setLoading(false);
      }
    }
    fetchSessions();
  }, []);

  const doctorSessions = useMemo(
    () =>
      sessions.filter((session) =>
        userInfo?.userType === 'doctor'
          ? session.doctorId === userInfo.sub || session.doctorId === userInfo.email
          : true,
      ),
    [sessions, userInfo],
  );

  const patientSessions = useMemo(
    () =>
      sessions.filter((session) =>
        userInfo?.userType === 'patient'
          ? session.patientId === userInfo.sub || session.patientId === userInfo.email
          : true,
      ),
    [sessions, userInfo],
  );

  async function runPatientAction(sessionId: string, kind: 'insight' | 'chat') {
    try {
      setActionSessionId(sessionId);
      setActionResult({ answer: 'Loading…' });
      const endpoint = kind === 'insight' ? 'insights' : 'chat';
      const prompt =
        kind === 'insight'
          ? 'Summarize this session in simple terms for the patient.'
          : 'The patient wants more guidance. Explain what happens next.';
      const response = await fetch(`${API_BASE}/sessions/${sessionId}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: prompt }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || data.message || 'Action failed');
      }
      setActionResult({ answer: data.answer, modelId: data.modelId });
    } catch (err) {
      setActionResult({ answer: err instanceof Error ? err.message : 'Unable to fetch response' });
    }
  }

  const renderSessionCard = (session: SessionRecord) => (
    <div
      key={session.sessionId}
      className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col gap-2"
    >
      <p className="text-xs uppercase tracking-wide text-slate-500">Session ID</p>
      <p className="text-lg font-semibold text-slate-900">{session.sessionId}</p>
      <p className="text-sm text-slate-600">Doctor language: {session.doctorLanguage || '—'}</p>
      <p className="text-sm text-slate-600">Patient language: {session.patientLanguage || '—'}</p>
      <p className="text-sm text-slate-500">Last update: {session.lastInteractionAt || 'n/a'}</p>
      <div className="flex gap-2 mt-2">
        <Link
          href={`/session/${session.sessionId}`}
          className="flex-1 text-center py-2 rounded-xl bg-indigo-600 text-white text-sm hover:bg-indigo-700"
        >
          Open session
        </Link>
      </div>
    </div>
  );

  const renderPatientCard = (session: SessionRecord) => (
    <div
      key={session.sessionId}
      className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col gap-2"
    >
      <p className="text-xs uppercase tracking-wide text-slate-500">Session</p>
      <p className="text-lg font-semibold text-slate-900">{session.sessionId}</p>
      <p className="text-sm text-slate-600">Doctor: {session.doctorId || '—'}</p>
      <p className="text-sm text-slate-600">Languages: {session.patientLanguage || '—'} ↔ {session.doctorLanguage || '—'}</p>
      <p className="text-sm text-slate-500">Updated: {session.lastInteractionAt || 'n/a'}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        <button
          onClick={() => runPatientAction(session.sessionId, 'insight')}
          className="flex-1 min-w-[140px] text-center py-2 rounded-xl bg-emerald-600 text-white text-sm hover:bg-emerald-700"
        >
          Get insight
        </button>
        <button
          onClick={() => runPatientAction(session.sessionId, 'chat')}
          className="flex-1 min-w-[140px] text-center py-2 rounded-xl bg-slate-900 text-white text-sm hover:bg-slate-800"
        >
          Learn more
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white px-6 py-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-400">Clinical control center</p>
            <h1 className="text-3xl font-bold">Welcome back, {userInfo?.name || 'Care Team'}</h1>
            <p className="text-slate-400">Monitor active sessions, review transcripts, and deliver AI insights.</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">View as</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => setViewAs('doctor')}
                className={`px-4 py-2 rounded-xl ${viewAs === 'doctor' ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                Doctor
              </button>
              <button
                onClick={() => setViewAs('patient')}
                className={`px-4 py-2 rounded-xl ${viewAs === 'patient' ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                Patient
              </button>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">
            Loading sessions…
          </div>
        ) : error ? (
          <div className="bg-red-900/40 border border-red-700 rounded-2xl p-6 text-center text-red-200">
            {error}
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-xl font-semibold text-white">
                {viewAs === 'doctor' ? 'Doctor overview' : 'Patient history'}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {(viewAs === 'doctor' ? doctorSessions : patientSessions).map((session) =>
                  viewAs === 'doctor' ? renderSessionCard(session) : renderPatientCard(session),
                )}
                {!sessions.length && (
                  <div className="p-6 bg-slate-900/70 border border-slate-800 rounded-2xl text-slate-400">
                    No sessions yet.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-white">AI response</h2>
              <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 min-h-[220px]">
                {actionResult && actionSessionId ? (
                  <>
                    <p className="text-sm uppercase tracking-wide text-slate-500">Session</p>
                    <p className="text-lg font-semibold text-white mb-3">{actionSessionId}</p>
                    <p className="text-sm whitespace-pre-wrap text-slate-100">{actionResult.answer}</p>
                    {actionResult.modelId && (
                      <p className="text-xs text-slate-500 mt-3">Model: {actionResult.modelId}</p>
                    )}
                  </>
                ) : (
                  <p className="text-slate-500 text-sm">
                    Trigger “Get insight” or “Learn more” from a session to see the response.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
