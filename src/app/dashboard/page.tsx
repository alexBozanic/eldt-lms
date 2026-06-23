"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ProgressBar, StatusBadge } from "@/components/progress/progress-bar";
import { normalizeSignupCode } from "@/lib/signup-code";

type ModuleProgress = {
  id: string;
  code: string;
  title: string;
  sequence: number;
  status: "not_started" | "in_progress" | "completed";
  completedLessons: number;
  totalLessons: number;
};

type EnrollmentProgress = {
  id: string;
  status: string;
  progressPercent: number;
  enrolledAt: string;
  completedAt: string | null;
  lastActivityAt: string | null;
  course: { id: string; title: string; credentialType: string };
  modules: ModuleProgress[];
  completedModules: number;
  totalModules: number;
  currentModule: { code: string; title: string } | null;
};

type Student = {
  id: string;
  firstName: string;
  lastName: string;
  user: { email: string; status: string };
  enrollments: EnrollmentProgress[];
};

type Summary = {
  studentCount: number;
  activeEnrollments: number;
  completedEnrollments: number;
  averageProgress: number;
};

type Filter = "all" | "in_progress" | "completed" | "not_started";

function formatRelativeTime(iso: string | null) {
  if (!iso) return "No activity yet";
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Active today";
  if (diffDays === 1) return "Active yesterday";
  if (diffDays < 7) return `Active ${diffDays} days ago`;
  return date.toLocaleDateString();
}

function moduleIcon(status: ModuleProgress["status"]) {
  if (status === "completed") return "✓";
  if (status === "in_progress") return "◐";
  return "○";
}

export default function DashboardPage() {
  const { authFetch, loading: authLoading } = useRequireAuth(["INSTRUCTOR", "SCHOOL_ADMIN"]);
  const [students, setStudents] = useState<Student[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [signupCode, setSignupCode] = useState("");
  const [registrationLink, setRegistrationLink] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const loadStudents = useCallback(() => {
    return authFetch("/api/dashboard/students")
      .then((r) => r.json())
      .then((d) => {
        setStudents(d.students ?? []);
        setSummary(d.summary ?? null);
      });
  }, [authFetch]);

  useEffect(() => {
    if (authLoading) return;
    void loadStudents();
    authFetch("/api/dashboard/school")
      .then((r) => r.json())
      .then((d) => {
        if (d.school?.signupCode) {
          setSignupCode(d.school.signupCode);
          const code = normalizeSignupCode(d.school.signupCode);
          setRegistrationLink(`${window.location.origin}/join/${encodeURIComponent(code)}`);
        }
      });
  }, [authFetch, authLoading, loadStudents]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch =
        !query ||
        `${student.firstName} ${student.lastName}`.toLowerCase().includes(query) ||
        student.user.email.toLowerCase().includes(query) ||
        student.enrollments.some((e) => e.course.title.toLowerCase().includes(query));

      if (!matchesSearch) return false;
      if (filter === "all") return true;

      return student.enrollments.some((enrollment) => {
        if (filter === "completed") return enrollment.status === "completed";
        if (filter === "in_progress") return enrollment.status === "active" && enrollment.progressPercent > 0;
        if (filter === "not_started") return enrollment.status === "active" && enrollment.progressPercent === 0;
        return true;
      });
    });
  }, [students, search, filter]);

  function copyCode() {
    navigator.clipboard.writeText(signupCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  function copyLink() {
    navigator.clipboard.writeText(registrationLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted">
        Loading…
      </div>
    );
  }

  return (
    <AppShell title="Instructor Dashboard">
      <section className="mb-8 rounded-2xl border border-primary/20 bg-surface-raised p-6">
        <h2 className="text-lg font-semibold">Student signup code</h2>
        <p className="mt-2 text-sm text-muted">
          Give this code to new students so they register under your school only. Students enter it at{" "}
          <Link href="/signup" className="text-primary underline">
            /signup
          </Link>{" "}
          or use the registration link below.
        </p>
        {signupCode && (
          <div className="mt-5 space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Your code</p>
              <div className="flex flex-wrap items-center gap-3">
                <code className="rounded-xl bg-surface px-5 py-4 text-2xl font-semibold tracking-widest">
                  {signupCode}
                </code>
                <button type="button" onClick={copyCode} className="btn-primary shrink-0">
                  {copiedCode ? "Copied!" : "Copy code"}
                </button>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
                Registration link (optional)
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <code className="flex-1 rounded-xl bg-surface px-4 py-3 text-sm break-all">
                  {registrationLink}
                </code>
                <button type="button" onClick={copyLink} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface shrink-0">
                  {copiedLink ? "Copied!" : "Copy link"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {summary && summary.studentCount > 0 && (
        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface-raised p-5">
            <p className="text-sm text-muted">Students</p>
            <p className="mt-1 text-2xl font-semibold">{summary.studentCount}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface-raised p-5">
            <p className="text-sm text-muted">Active courses</p>
            <p className="mt-1 text-2xl font-semibold">{summary.activeEnrollments}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface-raised p-5">
            <p className="text-sm text-muted">Completed</p>
            <p className="mt-1 text-2xl font-semibold">{summary.completedEnrollments}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface-raised p-5">
            <p className="text-sm text-muted">Average progress</p>
            <p className="mt-1 text-2xl font-semibold">{Math.round(summary.averageProgress)}%</p>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-surface-raised p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Student progress</h2>
            <p className="mt-1 text-sm text-muted">
              Track each student&apos;s course and module completion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStudents()}
            className="rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-surface"
          >
            Refresh
          </button>
        </div>

        {students.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or course…"
              className="input-field min-w-[220px] flex-1"
            />
            <div className="flex flex-wrap gap-2">
              {(["all", "in_progress", "completed", "not_started"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    filter === value
                      ? "bg-primary text-white"
                      : "border border-border bg-surface hover:bg-border/30"
                  }`}
                >
                  {value === "all" ? "All" : value.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredStudents.length === 0 ? (
          <p className="mt-6 text-sm text-muted">
            {students.length === 0
              ? "No students yet. Share your registration link to get started."
              : "No students match your search or filter."}
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {filteredStudents.map((student) => {
              const isExpanded = expandedStudent === student.id;
              const latestActivity = student.enrollments.reduce<string | null>((latest, enrollment) => {
                if (!enrollment.lastActivityAt) return latest;
                if (!latest || enrollment.lastActivityAt > latest) return enrollment.lastActivityAt;
                return latest;
              }, null);

              return (
                <div key={student.id} className="rounded-xl border border-border bg-surface">
                  <button
                    type="button"
                    onClick={() => setExpandedStudent(isExpanded ? null : student.id)}
                    className="flex w-full items-start justify-between gap-4 p-4 text-left"
                  >
                    <div>
                      <p className="font-medium">
                        {student.firstName} {student.lastName}
                      </p>
                      <p className="text-sm text-muted">{student.user.email}</p>
                      <p className="mt-1 text-xs text-muted">{formatRelativeTime(latestActivity)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm text-muted">
                        {student.enrollments.length} course{student.enrollments.length === 1 ? "" : "s"}
                      </span>
                      <span className="text-muted">{isExpanded ? "▲" : "▼"}</span>
                    </div>
                  </button>

                  <div className="space-y-4 border-t border-border px-4 pb-4 pt-3">
                    {student.enrollments.map((enrollment) => (
                      <div key={enrollment.id} className="rounded-lg border border-border/60 bg-surface-raised p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{enrollment.course.title}</p>
                            <p className="mt-1 text-sm text-muted">
                              {enrollment.completedModules} of {enrollment.totalModules} modules complete
                              {enrollment.currentModule && enrollment.status !== "completed" && (
                                <> · Current: {enrollment.currentModule.code} {enrollment.currentModule.title}</>
                              )}
                            </p>
                          </div>
                          <StatusBadge status={enrollment.status} />
                        </div>

                        <div className="mt-4">
                          <ProgressBar percent={enrollment.progressPercent} label="Course progress" />
                        </div>

                        {isExpanded && (
                          <div className="mt-4 space-y-2">
                            {enrollment.modules.map((courseModule) => (
                              <div
                                key={courseModule.id}
                                className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-sm"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className={
                                      courseModule.status === "completed"
                                        ? "text-green-600"
                                        : courseModule.status === "in_progress"
                                          ? "text-blue-600"
                                          : "text-muted"
                                    }
                                    aria-hidden
                                  >
                                    {moduleIcon(courseModule.status)}
                                  </span>
                                  <span className="truncate">
                                    <span className="font-medium">{courseModule.code}</span> {courseModule.title}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="text-xs text-muted">
                                    {courseModule.completedLessons}/{courseModule.totalLessons} lessons
                                  </span>
                                  <StatusBadge status={courseModule.status} />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
