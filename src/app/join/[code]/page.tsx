"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { TOKEN_STORAGE_KEY } from "@/lib/auth/types";

type Course = { id: string; title: string; description: string | null };

export default function JoinPage() {
  const params = useParams();
  const code = String(params.code ?? "");
  const router = useRouter();
  const [schoolName, setSchoolName] = useState("");
  const [signupCode, setSignupCode] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    courseIds: [] as string[],
  });

  useEffect(() => {
    fetch(`/api/join/${encodeURIComponent(code)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Invalid signup code");
        return r.json();
      })
      .then((data) => {
        setSchoolName(data.school.name);
        setSignupCode(data.school.signupCode ?? code);
        setCourses(data.courses ?? []);
      })
      .catch(() => setError("This signup code is invalid or the school is unavailable."))
      .finally(() => setLoading(false));
  }, [code]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.courseIds.length === 0) {
      setError("Select at least one course to continue.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Registration failed");
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      router.push("/learn");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted">Loading…</p>
      </div>
    );
  }

  if (error && !schoolName) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6">
        <p className="text-red-600">{error}</p>
        <Link href="/signup" className="text-primary underline">
          Try a different signup code
        </Link>
        <Link href="/login" className="text-sm text-muted underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl border border-border bg-surface-raised p-8 shadow-sm">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">Student registration</p>
          <h1 className="mt-2 text-2xl font-semibold text-foreground">{schoolName}</h1>
          {signupCode && (
            <p className="mt-2 text-sm text-muted">
              School code: <span className="font-mono font-medium text-foreground">{signupCode}</span>
            </p>
          )}
          <p className="mt-2 text-muted">
            Create your account, choose your course, and start training. You can sign back in anytime
            at the login page to continue where you left off.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">First name</span>
                <input
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="input-field"
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Last name</span>
                <input
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="input-field"
                  required
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Password</span>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                minLength={8}
                className="input-field"
                required
              />
            </label>

            <fieldset>
              <legend className="mb-3 text-sm font-medium">Select your course (required)</legend>
              {courses.length === 0 ? (
                <p className="text-sm text-red-600">
                  No courses are available for this school yet. Contact your instructor.
                </p>
              ) : (
                <div className="space-y-2">
                  {courses.map((c) => (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4 transition hover:border-primary/40"
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={form.courseIds.includes(c.id)}
                        onChange={(e) => {
                          setForm({
                            ...form,
                            courseIds: e.target.checked
                              ? [...form.courseIds, c.id]
                              : form.courseIds.filter((id) => id !== c.id),
                          });
                        }}
                      />
                      <span>
                        <span className="block font-medium">{c.title}</span>
                        {c.description && (
                          <span className="mt-0.5 block text-sm text-muted">{c.description}</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting || courses.length === 0 || form.courseIds.length === 0}
              className="btn-primary w-full"
            >
              {submitting ? "Creating account…" : "Create account & start learning"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already registered?{" "}
            <Link href="/login" className="text-primary underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
