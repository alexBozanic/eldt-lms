"use client";

import { AuthProvider } from "@/components/auth/auth-provider";
import { IframeResize, RoleRedirect } from "@/components/layout/iframe-resize";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <IframeResize />
      <RoleRedirect />
      {children}
    </AuthProvider>
  );
}
