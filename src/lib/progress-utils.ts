import type { ProgressState } from "@/generated/prisma/client";

export function isModuleComplete(
  lessons: { id: string }[],
  progress: { lessonId: string; state: ProgressState | string }[],
) {
  return (
    lessons.length > 0 &&
    lessons.every((l) =>
      progress.some((p) => p.lessonId === l.id && p.state === "completed"),
    )
  );
}

export function moduleProgressPercent(
  lessons: { id: string }[],
  progress: { lessonId: string; state: ProgressState | string }[],
) {
  if (!lessons.length) return 0;
  const completed = lessons.filter((l) =>
    progress.some((p) => p.lessonId === l.id && p.state === "completed"),
  ).length;
  return (completed / lessons.length) * 100;
}

export function getModuleStatus(
  lessons: { id: string }[],
  progress: { lessonId: string; state: ProgressState | string }[],
): "not_started" | "in_progress" | "completed" {
  if (isModuleComplete(lessons, progress)) return "completed";
  const started = lessons.some((l) =>
    progress.some((p) => p.lessonId === l.id && p.state !== "not_started"),
  );
  return started ? "in_progress" : "not_started";
}
