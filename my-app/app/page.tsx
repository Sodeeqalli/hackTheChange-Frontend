'use client';

import React, { useState } from 'react';
import LoginForm from '../components/LoginForm';
import SignupForm from '../components/SignupForm';
import ConfirmSignupForm from '../components/ConfirmSignupForm';
import ResendCodeForm from '../components/ResendCodeForm';

type Tab = 'login' | 'signup' | 'confirm' | 'resend';

const tabs: { id: Tab; label: string }[] = [
  { id: 'login', label: 'Login' },
  { id: 'signup', label: 'Sign up' },
  { id: 'confirm', label: 'Confirm code' },
  { id: 'resend', label: 'Resend code' },
];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('login');

  const renderForm = () => {
    switch (activeTab) {
      case 'login':
        return (
          <LoginForm
            baseUrl={API_BASE_URL}
            onSwitch={(tab) => setActiveTab(tab === 'signup' ? 'signup' : 'confirm')}
          />
        );
      case 'signup':
        return <SignupForm baseUrl={API_BASE_URL} onSwitch={(tab) => setActiveTab(tab)} />;
      case 'confirm':
        return <ConfirmSignupForm baseUrl={API_BASE_URL} onSwitch={(tab) => setActiveTab(tab)} />;
      case 'resend':
        return <ResendCodeForm baseUrl={API_BASE_URL} onSwitch={() => setActiveTab('confirm')} />;
      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{ zIndex: -1 }}
      >
        <div className="absolute -top-32 -right-10 h-72 w-72 rounded-full bg-indigo-500/30 blur-[160px]" />
        <div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-purple-500/20 blur-[220px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
        <section className="relative z-10 flex-1 flex items-center justify-center px-4 py-16 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Welcome back</p>
              <h1 className="mt-3 text-4xl font-semibold leading-tight text-white">
                Enter the care management desk
              </h1>
              <p className="mt-3 text-base text-slate-400">
                Sign in, open a new account, or finish onboarding. Every action is routed through
                the secure clinical environment configured by your organization.
              </p>
            </div>

            <div className="rounded-full bg-slate-900/80 p-1 shadow-lg shadow-slate-950/60 ring-1 ring-slate-800">
              <nav className="grid grid-cols-4 gap-1 text-sm font-medium">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full px-3 py-2 transition ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="mt-8">{renderForm()}</div>
          </div>
        </section>

        <aside className="relative z-10 hidden flex-1 bg-gradient-to-br from-indigo-600/80 via-indigo-500/80 to-purple-500/80 lg:flex">
          <div className="relative z-10 m-auto max-w-lg px-10 py-12 text-white">
            <p className="text-sm uppercase tracking-[0.3em] text-white/70">Platform snapshot</p>
            <h2 className="mt-3 text-4xl font-semibold">Trusted onboarding for care teams</h2>
            <p className="mt-4 text-white/80">
              Bring clinicians and patients onto your network with confidence, verify access in
              minutes, and maintain compliant session handling from day one.
            </p>
            <ul className="mt-8 space-y-3 text-white/80">
              <li className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-white" />
                Concierge-level onboarding for clinics and partners
              </li>
              <li className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-white" />
                Clear separation between clinical and patient experiences
              </li>
              <li className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-white" />
                Enterprise-grade safeguards for every session and credential
              </li>
            </ul>
          </div>
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/30 to-transparent"
            aria-hidden
            style={{ zIndex: -1 }}
          />
        </aside>
      </div>
    </div>
  );
}
