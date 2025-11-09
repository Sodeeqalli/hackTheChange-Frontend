'use client';

import React, { useState, FormEvent } from 'react';

type SwitchTab = 'login' | 'resend';

interface ConfirmSignupFormProps {
  baseUrl: string;
  onSwitch?: (tab: SwitchTab) => void;
}

export default function ConfirmSignupForm({ baseUrl, onSwitch }: ConfirmSignupFormProps) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: code.trim() }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Unable to confirm account');
      }

      setSuccess('Account confirmed! You can now log in.');
      setEmail('');
      setCode('');
      onSwitch?.('login');
    } catch (err) {
      console.error('Confirm error:', err);
      setError(err instanceof Error ? err.message : 'Unable to confirm account');
    } finally {
      setLoading(false);
    }
  };

  const fieldShell =
    'rounded-2xl border border-slate-800/60 bg-slate-900/50 px-4 py-3 text-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/30 transition';

  return (
    <div className="w-full max-w-lg rounded-3xl border border-slate-800/60 bg-slate-950/85 p-8 text-white shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-6 space-y-2 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-slate-400">Step 2 · Verify</p>
        <h2 className="text-3xl font-semibold">Confirm your account</h2>
        <p className="text-sm text-slate-400">
          Enter the code we emailed to finish activating your workspace access.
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
          <div className={fieldShell}>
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

        <label className="space-y-2">
          <span className="text-sm font-medium text-slate-300">Verification code</span>
          <div className={fieldShell}>
            <input
              type="text"
              required
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full bg-transparent text-base tracking-[0.3em] placeholder-slate-500 focus:outline-none"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-400 to-purple-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? 'Confirming…' : 'Confirm account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        Need a new code?{' '}
        <button onClick={() => onSwitch?.('resend')} className="font-semibold text-indigo-300 hover:text-white">
          Resend verification
        </button>
      </p>
    </div>
  );
}
