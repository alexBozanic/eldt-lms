import { Suspense } from "react";

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="p-4 text-sm">Loading...</div>}>{children}</Suspense>;
}
