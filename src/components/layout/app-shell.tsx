"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-surface-raised px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold">{title}</h1>
            {user && <p className="text-xs text-muted">{user.fullName} · {user.role.replace("_", " ")}</p>}
          </div>
          <nav className="flex items-center gap-3 text-sm">
            {user?.role === "PLATFORM_ADMIN" && (
              <Link href="/admin" className="text-primary hover:underline">
                Admin
              </Link>
            )}
            {(user?.role === "INSTRUCTOR" || user?.role === "SCHOOL_ADMIN") && (
              <Link href="/dashboard" className="text-primary hover:underline">
                Dashboard
              </Link>
            )}
            {user?.role === "STUDENT" && (
              <Link href="/learn" className="text-primary hover:underline">
                Learn
              </Link>
            )}
            <button type="button" onClick={logout} className="text-muted hover:text-foreground">
              Sign out
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
