"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ProgressBar, StatusBadge } from "@/components/progress/progress-bar";
import { isModuleComplete } from "@/lib/progress-utils";

type Module = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  lessons: { id: string; code: string; title: string; content: string | null }[];
};

type CourseView = {
  course: {
    id: string;
    title: string;
    credentialType: string;
    modules: Module[];
  };
  enrollment: {
    id: string;
    status: string;
    progressPercent: number;
    progress: { lessonId: string; state: string }[];
  } | null;
};

export default function LearnPage() {
  const { authFetch, loading: authLoading } = useRequireAuth(["STUDENT"]);
  const [courseViews, setCourseViews] = useState<CourseView[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [expandedModule, setExpandedModule] = useState("");
  const [selectedLesson, setSelectedLesson] = useState("");
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await authFetch("/api/learn/enrollments").then((r) => r.json());
    const views = (data.courseViews ?? []) as CourseView[];
    setCourseViews(views);
    return views;
  }, [authFetch]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial course selection after fetch
    void refresh()
      .then((views) => {
        if (cancelled) return;
        const first = views[0];
        if (first) {
          setSelectedCourseId(first.course.id);
          const firstMod = first.course.modules[0];
          if (firstMod) {
            setExpandedModule(firstMod.id);
            setSelectedLesson(firstMod.lessons[0]?.id ?? "");
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, refresh]);

  const selected = courseViews.find((v) => v.course.id === selectedCourseId);
  const enrollment = selected?.enrollment;
  const modules = selected?.course.modules ?? [];
  const progress = enrollment?.progress ?? [];

  const activeModule = modules.find((m) => m.id === expandedModule);
  const lesson = activeModule?.lessons.find((l) => l.id === selectedLesson);

  const completedModules = modules.filter((m) => isModuleComplete(m.lessons, progress)).length;
  const progressPercent = enrollment?.progressPercent ?? 0;

  async function selectCourse(courseId: string) {
    const view = courseViews.find((v) => v.course.id === courseId);
    if (!view) return;

    if (!view.enrollment) {
      await authFetch("/api/learn/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const views = await refresh();
      const updated = views.find((v) => v.course.id === courseId);
      setSelectedCourseId(courseId);
      const mod = updated?.course.modules[0];
      setExpandedModule(mod?.id ?? "");
      setSelectedLesson(mod?.lessons[0]?.id ?? "");
      return;
    }

    setSelectedCourseId(courseId);
    const mod = view.course.modules[0];
    setExpandedModule(mod?.id ?? "");
    setSelectedLesson(mod?.lessons[0]?.id ?? "");
  }

  async function markModuleComplete(moduleId: string) {
    if (!enrollment) return;
    setCompleting(moduleId);
    await authFetch(`/api/learn/modules/${moduleId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId: enrollment.id }),
    });
    await refresh();
    setCompleting(null);
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted">
        Loading your courses…
      </div>
    );
  }

  if (courseViews.length === 0) {
    return (
      <AppShell title="My Training">
        <div className="rounded-2xl border border-border bg-surface-raised p-8 text-center">
          <p className="text-lg text-muted">No courses are available for your school yet.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="My Training">
      <div className="mb-6">
        <label htmlFor="course-select" className="mb-2 block text-sm font-medium text-muted">
          Your courses
        </label>
        <select
          id="course-select"
          value={selectedCourseId}
          onChange={(e) => selectCourse(e.target.value)}
          className="input-field text-base"
        >
          {courseViews.map((v) => {
            const pct = v.enrollment ? Math.round(v.enrollment.progressPercent) : 0;
            const moduleCount = v.course.modules.length;
            return (
              <option key={v.course.id} value={v.course.id}>
                {v.course.title} — {moduleCount} modules{v.enrollment ? ` · ${pct}%` : " · not started"}
              </option>
            );
          })}
        </select>
      </div>

      {selected && (
        <>
          <div className="mb-8 rounded-2xl border border-border bg-surface-raised p-6">
            <h2 className="text-xl font-semibold">{selected.course.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {completedModules} of {modules.length} modules complete
            </p>
            <div className="mt-5">
              <ProgressBar percent={progressPercent} label="Course progress" />
            </div>
            {enrollment && (
              <p className="mt-3 text-sm">
                Status: <StatusBadge status={enrollment.status} />
              </p>
            )}
            {!enrollment && (
              <p className="mt-3 text-sm text-muted">
                Select this course above to begin — your progress will be tracked automatically.
              </p>
            )}
          </div>

          {enrollment && (
            <div className="space-y-4">
              {modules.map((mod) => {
                const complete = isModuleComplete(mod.lessons, progress);
                const isOpen = expandedModule === mod.id;
                const started = mod.lessons.some((l) =>
                  progress.some((p) => p.lessonId === l.id && p.state !== "not_started"),
                );
                const moduleStatus = complete ? "completed" : started ? "in_progress" : "not_started";

                return (
                  <section
                    key={mod.id}
                    className={`rounded-2xl border bg-surface-raised transition ${
                      complete ? "border-green-200" : "border-border"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedModule(isOpen ? "" : mod.id);
                        if (!isOpen && mod.lessons[0]) setSelectedLesson(mod.lessons[0].id);
                      }}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left"
                    >
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-primary">
                          {mod.code}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold">{mod.title}</h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <StatusBadge status={moduleStatus} />
                        <span className="text-muted">{isOpen ? "▲" : "▼"}</span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-border px-5 pb-5 pt-4">
                        <div className="mb-4 flex flex-wrap gap-2">
                          {mod.lessons.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => setSelectedLesson(l.id)}
                              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                                selectedLesson === l.id
                                  ? "bg-primary text-white"
                                  : "bg-surface text-foreground hover:bg-border/50"
                              }`}
                            >
                              {l.code} {l.title}
                            </button>
                          ))}
                        </div>

                        {lesson && mod.lessons.some((l) => l.id === selectedLesson) && (
                          <article className="lesson-content rounded-xl bg-surface p-6">
                            <h4 className="mb-4 text-lg font-semibold">
                              {lesson.code} — {lesson.title}
                            </h4>
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {lesson.content ?? "_No content available._"}
                            </ReactMarkdown>
                          </article>
                        )}

                        {!complete && (
                          <div className="mt-5 flex justify-end">
                            <button
                              type="button"
                              onClick={() => markModuleComplete(mod.id)}
                              disabled={completing === mod.id}
                              className="btn-primary"
                            >
                              {completing === mod.id ? "Saving…" : "Mark module complete"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
