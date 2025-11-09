'use client';

import React, { useState, FormEvent } from 'react';

type SwitchTab = 'confirm';

interface ResendCodeFormProps {
  baseUrl: string;
  onSwitch?: (tab: SwitchTab) => void;
}

export default function ResendCodeForm({ baseUrl, onSwitch }: ResendCodeFormProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/resend-confirmation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Unable to resend code');
      }

      setSuccess('Verification code resent! Check your email.');
      onSwitch?.('confirm');
    } catch (err) {
      console.error('Resend error:', err);
      setError(err instanceof Error ? err.message : 'Unable to resend code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-lg rounded-3xl border border-slate-800/60 bg-slate-950/85 p-8 text-white shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-6 space-y-2 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-slate-400">Need a new link?</p>
        <h2 className="text-3xl font-semibold">Resend verification</h2>
        <p className="text-sm text-slate-400">
          We’ll send another confirmation code to your inbox immediately.
        </p>
      </div>
      {error && (
        <p className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      {success && (
        <p className="mb-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">
          {success}
        </p>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="space-y-2">
          <span className="text-sm font-medium text-slate-300">Email</span>
          <div className="rounded-2xl border border-slate-800/60 bg-slate-900/50 px-4 py-3 text-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/30 transition">
            <input
              type="email"
              required
              placeholder="you@clinic.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-transparent text-base placeholder-slate-500 focus:outline-none"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-400 to-purple-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? 'Sending…' : 'Resend code'}
        </button>
      </form>
    </div>
  );
}
