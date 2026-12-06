'use client';

import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { AuthSplashScreen } from './auth-splash-screen';

const PUBLIC_PATHS = ['/', '/explore', '/share', '/privacy'];

const AuthWrapper = ({ children }: { children: React.ReactNode }) => {
  const { loading } = useAuth();
  const pathname = usePathname();

  const isPublicRoute =
    pathname !== null &&
    PUBLIC_PATHS.some((route) => pathname === route || (route !== '/' && pathname.startsWith(`${route}/`)));

  if (loading && !isPublicRoute) {
    return <AuthSplashScreen />;
  }

  return <>{children}</>;
};

export default AuthWrapper;
