"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { normalizeSignupCode } from "@/lib/signup-code";

export default function SignupHubPage() {
  const router = useRouter();
  const [signupCode, setSignupCode] = useState("");
  const [codeError, setCodeError] = useState("");

  function goToStudentRegistration() {
    setCodeError("");
    const normalized = normalizeSignupCode(signupCode);
    if (!normalized || normalized.length < 4) {
      setCodeError("Enter the signup code from your CDL school (e.g. ABCD-1234).");
      return;
    }
    router.push(`/join/${encodeURIComponent(normalized)}`);
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Create your account</h1>
          <p className="mt-2 text-sm text-muted">Choose how you&apos;re joining the platform.</p>
        </div>

        <div className="rounded-2xl border-2 border-primary/30 bg-surface-raised p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Students</p>
          <h2 className="mt-1 text-lg font-semibold">Register with your school&apos;s signup code</h2>
          <p className="mt-2 text-sm text-muted">
            Your CDL school will give you a signup code when you enroll. Enter it below to create
            your account and choose your course — you&apos;ll only be linked to that school.
          </p>

          <label className="mt-5 block">
            <span className="mb-1.5 block text-sm font-medium">School signup code</span>
            <input
              value={signupCode}
              onChange={(e) => setSignupCode(e.target.value.toUpperCase())}
              placeholder="ABCD-1234"
              className="input-field font-mono tracking-wider"
              autoComplete="off"
            />
          </label>
          {codeError && <p className="mt-2 text-sm text-red-600">{codeError}</p>}
          <button type="button" onClick={goToStudentRegistration} className="btn-primary mt-4 w-full">
            Continue to student registration
          </button>
        </div>

        <div className="rounded-2xl border border-border bg-surface-raised p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">CDL schools</p>
          <h2 className="mt-1 text-lg font-semibold">Register a new school</h2>
          <p className="mt-2 text-sm text-muted">
            For school owners and instructors setting up training for the first time — not for
            students. You&apos;ll receive a signup code to share with your trainees.
          </p>
          <Link href="/signup/school" className="mt-4 inline-block text-sm font-medium text-primary underline">
            Register your CDL school →
          </Link>
        </div>

        <p className="text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-primary underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
