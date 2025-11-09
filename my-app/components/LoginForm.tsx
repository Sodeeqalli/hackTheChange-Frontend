'use client';

import React, { useState, FormEvent } from 'react';
import { EnvelopeIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/navigation';
import { getUserInfo } from '@/utils/auth';

type Tab = 'signup' | 'confirm';

interface LoginFormProps {
  baseUrl: string;
  onSwitch?: (tab: Tab) => void;
}

export default function LoginForm({ baseUrl, onSwitch }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const routeToPortal = () => {
    const info = getUserInfo();
    if (info?.userType === 'doctor') {
      router.push('/portal/doctor');
    } else if (info?.userType === 'patient') {
      router.push('/portal/patient');
    } else {
      router.push('/portal');
    }
  };

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          setError(data.message || 'Your account is not confirmed yet.');
          onSwitch?.('confirm');
          setSuccess('Please enter the verification code we emailed to finish activating your account.');
          return;
        }
        if (response.status === 401) {
          setError(data.message || 'Invalid email or password.');
          return;
        }
        throw new Error(data.error || data.message || 'Login failed');
      }

      if (typeof window !== 'undefined' && data.tokens) {
        localStorage.setItem('accessToken', data.tokens.AccessToken);
        localStorage.setItem('idToken', data.tokens.IdToken);
        localStorage.setItem('refreshToken', data.tokens.RefreshToken);
        setSuccess('Login successful! Redirecting to your portal…');
        routeToPortal();
        return;
      }

      setSuccess('Login successful! Tokens stored locally.');
    } catch (err) {
      console.error('Login error:', err);
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const sharedFieldClasses =
    'flex items-center gap-3 rounded-2xl border border-slate-800/50 bg-slate-900/60 px-4 py-3 text-white transition focus-within:border-indigo-400 focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-indigo-500/40';

  return (
    <div className="w-full max-w-md rounded-3xl border border-slate-800/60 bg-slate-950/80 p-8 text-white shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-8 space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-indigo-300">Login</p>
        <h2 className="text-3xl font-semibold tracking-tight text-white">Access your account</h2>
        <p className="text-sm text-slate-400">
          Enter your credentials to manage appointments, review care plans, and collaborate securely
          across the platform.
        </p>
      </div>

      {error && (
        <p className="mb-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      {success && (
        <p className="mb-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          {success}
        </p>
      )}

      <form onSubmit={handleLogin} className="space-y-5">
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300" htmlFor="email">
            Email address
          </label>
          <div className={sharedFieldClasses}>
            <EnvelopeIcon className="h-5 w-5 text-slate-400" />
            <input
              id="email"
              type="email"
              placeholder="you@clinic.com"
              required
              className="flex-1 bg-transparent text-base text-white placeholder-slate-500 focus:outline-none"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300" htmlFor="password">
            Password
          </label>
          <div className={`${sharedFieldClasses} pr-3`}>
            <LockClosedIcon className="h-5 w-5 text-slate-400" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              required
              className="flex-1 bg-transparent text-base text-white placeholder-slate-500 focus:outline-none"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="text-xs font-medium uppercase tracking-wide text-indigo-300 hover:text-white"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
              defaultChecked
            />
            Keep me signed in on this device
          </label>
          <button
            type="button"
            onClick={() => onSwitch?.('confirm')}
            className="font-medium text-indigo-300 hover:text-white"
          >
            Verify your email?
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-400 to-purple-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? 'Securing your session…' : 'Sign in'}
        </button>
      </form>

      <div className="mt-6 space-y-2 text-sm text-slate-400">
        <p>
          Don’t have an account yet?{' '}
          <button
            onClick={() => onSwitch?.('signup')}
            className="font-semibold text-indigo-300 hover:text-white"
          >
            Create one now
          </button>
        </p>
        <p className="text-xs text-slate-500">
          By continuing you agree to our Privacy Policy and Terms of Service.
        </p>
      </div>
    </div>
  );
}
