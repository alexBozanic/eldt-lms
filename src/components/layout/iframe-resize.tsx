"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";

export function IframeResize() {
  useEffect(() => {
    function sendHeight() {
      const height = document.documentElement.scrollHeight;
      window.parent.postMessage({ type: "eldt-resize", height }, "*");
    }
    sendHeight();
    const observer = new ResizeObserver(sendHeight);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);
  return null;
}

export function RoleRedirect() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || !user) return;
    const path = window.location.pathname;
    if (path !== "/" && path !== "/login" && path !== "/signup" && path !== "/signup/school") return;

    if (user.role === "PLATFORM_ADMIN") window.location.href = "/admin";
    else if (user.role === "INSTRUCTOR" || user.role === "SCHOOL_ADMIN")
      window.location.href = "/dashboard";
    else if (user.role === "STUDENT") window.location.href = "/learn";
  }, [user, loading]);

  return null;
}
