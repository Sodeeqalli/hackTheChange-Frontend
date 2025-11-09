'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getUserInfo, isAuthenticated } from '@/utils/auth';

export default function PortalLanding() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const authed = isAuthenticated();
    const userInfo = getUserInfo();

    if (!authed || !userInfo?.userType) {
      router.replace('/');
      return;
    }

    router.replace(`/portal/${userInfo.userType}`);
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-3">
        <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Redirecting</p>
        <h1 className="text-3xl font-semibold">Preparing your portal</h1>
        <p className="text-slate-400 text-sm">
          We are routing you to the correct workspace based on your clinical role.
        </p>
      </div>
    </div>
  );
}

