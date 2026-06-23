import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { getModuleStatus } from "@/lib/progress-utils";
import { tenantFilter } from "@/lib/tenant";

export async function GET() {
  const user = await getAuthUser();
  if (!user || (user.role !== "INSTRUCTOR" && user.role !== "SCHOOL_ADMIN" && user.role !== "PLATFORM_ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const where = { ...tenantFilter(user), ...(user.schoolId ? { schoolId: user.schoolId } : {}) };

  const students = await prisma.student.findMany({
    where,
    include: {
      user: { select: { email: true, status: true } },
      enrollments: {
        where: { status: { in: ["active", "completed"] } },
        include: {
          progress: true,
          course: {
            select: {
              id: true,
              title: true,
              credentialType: true,
              modules: {
                orderBy: { sequence: "asc" },
                select: {
                  id: true,
                  code: true,
                  title: true,
                  sequence: true,
                  lessons: { select: { id: true }, orderBy: { sequence: "asc" } },
                },
              },
            },
          },
        },
        orderBy: { enrolledAt: "desc" },
      },
    },
    orderBy: { lastName: "asc" },
  });

  const roster = students.map((student) => {
    const seenCredentials = new Set<string>();
    const enrollments = student.enrollments
      .filter((enrollment) => {
        const cred = enrollment.course.credentialType;
        if (seenCredentials.has(cred)) return false;
        seenCredentials.add(cred);
        return true;
      })
      .map((enrollment) => {
        const progress = enrollment.progress;
        const modules = enrollment.course.modules.map((courseModule) => {
          const status = getModuleStatus(courseModule.lessons, progress);
          const completedLessons = courseModule.lessons.filter((lesson) =>
            progress.some((p) => p.lessonId === lesson.id && p.state === "completed"),
          ).length;

          return {
            id: courseModule.id,
            code: courseModule.code,
            title: courseModule.title,
            sequence: courseModule.sequence,
            status,
            completedLessons,
            totalLessons: courseModule.lessons.length,
          };
        });

        const completedModules = modules.filter((m) => m.status === "completed").length;
        const lastActivityAt = progress.reduce<Date | null>((latest, p) => {
          const viewed = p.lastViewedAt ?? p.completedAt;
          if (!viewed) return latest;
          return !latest || viewed > latest ? viewed : latest;
        }, null);

        return {
          id: enrollment.id,
          status: enrollment.status,
          progressPercent: Number(enrollment.progressPercent),
          enrolledAt: enrollment.enrolledAt,
          completedAt: enrollment.completedAt,
          lastActivityAt,
          course: {
            id: enrollment.course.id,
            title: enrollment.course.title,
            credentialType: enrollment.course.credentialType,
          },
          modules,
          completedModules,
          totalModules: modules.length,
          currentModule: modules.find((m) => m.status === "in_progress") ?? modules.find((m) => m.status === "not_started") ?? null,
        };
      });

    return {
      id: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      user: student.user,
      enrollments,
    };
  });

  const summary = {
    studentCount: roster.length,
    activeEnrollments: roster.reduce(
      (n, s) => n + s.enrollments.filter((e) => e.status === "active").length,
      0,
    ),
    completedEnrollments: roster.reduce(
      (n, s) => n + s.enrollments.filter((e) => e.status === "completed").length,
      0,
    ),
    averageProgress:
      roster.length === 0
        ? 0
        : roster.reduce(
            (sum, s) =>
              sum +
              (s.enrollments.length
                ? s.enrollments.reduce((eSum, e) => eSum + e.progressPercent, 0) / s.enrollments.length
                : 0),
            0,
          ) / roster.length,
  };

  return NextResponse.json({ students: roster, summary });
}
