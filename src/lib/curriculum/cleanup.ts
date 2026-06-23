import type { PrismaClient } from "@/generated/prisma/client";
import type { CredentialType } from "@/generated/prisma/client";

/** Remove duplicate non-template courses per school (keeps the one with the most lessons). */
export async function dedupeSchoolCourses(prisma: PrismaClient, schoolId: string) {
  const courses = await prisma.course.findMany({
    where: { schoolId, isTemplate: false },
    orderBy: { createdAt: "asc" },
  });

  const byCredential = new Map<CredentialType, typeof courses>();
  for (const course of courses) {
    const list = byCredential.get(course.credentialType) ?? [];
    list.push(course);
    byCredential.set(course.credentialType, list);
  }

  for (const [, list] of byCredential) {
    if (list.length <= 1) continue;

    const ranked = await Promise.all(
      list.map(async (course) => ({
        course,
        lessonCount: await prisma.lesson.count({
          where: { module: { courseId: course.id } },
        }),
      })),
    );
    ranked.sort((a, b) => b.lessonCount - a.lessonCount);

    const [, ...duplicates] = ranked.map((r) => r.course);
    for (const dup of duplicates) {
      await prisma.enrollment.updateMany({
        where: { courseId: dup.id },
        data: { status: "withdrawn" },
      });
      await prisma.course.delete({ where: { id: dup.id } });
    }
  }
}

/** One active/completed enrollment per credential type (most recently enrolled wins). */
export function dedupeEnrollments<
  T extends {
    id: string;
    enrolledAt: Date;
    status: string;
    course: { credentialType: CredentialType; title: string };
  },
>(enrollments: T[]): T[] {
  const byCredential = new Map<CredentialType, T>();
  for (const enrollment of enrollments) {
    const cred = enrollment.course.credentialType;
    const existing = byCredential.get(cred);
    if (!existing || enrollment.enrolledAt > existing.enrolledAt) {
      byCredential.set(cred, enrollment);
    }
  }
  const order: CredentialType[] = [
    "class_a",
    "class_b",
    "class_a_upgrade",
    "passenger",
    "school_bus",
    "hazmat",
  ];
  return order
    .filter((c) => byCredential.has(c))
    .map((c) => byCredential.get(c)!);
}
