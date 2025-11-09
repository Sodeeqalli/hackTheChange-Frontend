'use client';

import { useState } from 'react';
import SignupForm from '@/components/SignupForm';
import ConfirmSignupForm from '@/components/ConfirmSignupForm';
import ResendCodeForm from '@/components/ResendCodeForm';
import LoginForm from '@/components/LoginForm';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

type AuthTab = 'signup' | 'login' | 'confirm' | 'resend';

export default function AuthPage() {
  const [currentTab, setCurrentTab] = useState<AuthTab>('signup');

  const handleTabSwitch = (tab: AuthTab) => {
    setCurrentTab(tab);
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-purple-50 p-4">
      <div className="w-full max-w-2xl">
        <nav className="flex justify-center space-x-4 mb-8">
          <button
            onClick={() => setCurrentTab('signup')}
            className={`px-4 py-2 rounded-lg transition ${
              currentTab === 'signup'
                ? 'bg-indigo-600 text-white'
                : 'text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            Sign Up
          </button>
          <button
            onClick={() => setCurrentTab('login')}
            className={`px-4 py-2 rounded-lg transition ${
              currentTab === 'login'
                ? 'bg-indigo-600 text-white'
                : 'text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            Log In
          </button>
        </nav>

        {currentTab === 'signup' && (
          <SignupForm
            baseUrl={API_BASE_URL}
            onSwitch={(tab) => handleTabSwitch(tab as AuthTab)}
          />
        )}

        {currentTab === 'confirm' && (
          <ConfirmSignupForm
            baseUrl={API_BASE_URL}
            onSwitch={(tab) => handleTabSwitch(tab as AuthTab)}
          />
        )}

        {currentTab === 'resend' && (
          <ResendCodeForm
            baseUrl={API_BASE_URL}
            onSwitch={(tab) => handleTabSwitch(tab as AuthTab)}
          />
        )}

        {currentTab === 'login' && (
          <LoginForm
            baseUrl={API_BASE_URL}
            onSwitch={(tab) => handleTabSwitch(tab as AuthTab)}
          />
        )}
      </div>
    </main>
  );
}