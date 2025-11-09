'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUserInfo, isAuthenticated, type UserInfo } from '@/utils/auth';

type Role = 'doctor' | 'patient';

export function usePortalUser(expectedRole?: Role): { user: UserInfo | null; hydrated: boolean } {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setHydrated(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const user = useMemo(() => {
    if (!hydrated || typeof window === 'undefined') {
      return null;
    }
    return getUserInfo();
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') {
      return;
    }

    const authed = isAuthenticated();
    const info = authed ? getUserInfo() : null;

    if (!authed || !info?.userType) {
      router.replace('/');
      return;
    }

    if (expectedRole && info.userType !== expectedRole) {
      router.replace(`/portal/${info.userType}`);
    }
  }, [expectedRole, hydrated, router]);

  return { user, hydrated };
}
