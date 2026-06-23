import type { PrismaClient } from "@/generated/prisma/client";

export { isModuleComplete, moduleProgressPercent } from "@/lib/progress-utils";

export async function recomputeEnrollmentProgress(
  prisma: PrismaClient,
  enrollmentId: string,
) {
  const enrollment = await prisma.enrollment.findUniqueOrThrow({
    where: { id: enrollmentId },
    include: {
      course: {
        include: {
          modules: { include: { lessons: true }, orderBy: { sequence: "asc" } },
        },
      },
      progress: true,
    },
  });

  const modules = enrollment.course.modules;
  const completedModules = modules.filter((mod) =>
    mod.lessons.every((lesson) =>
      enrollment.progress.some(
        (p) => p.lessonId === lesson.id && p.state === "completed",
      ),
    ),
  ).length;

  const progressPercent = modules.length
    ? (completedModules / modules.length) * 100
    : 0;

  const allModulesComplete = modules.length > 0 && completedModules === modules.length;

  let status = enrollment.status;
  let completedAt = enrollment.completedAt;

  if (allModulesComplete && status !== "completed") {
    status = "completed";
    completedAt = new Date();
    await issueCertificate(prisma, enrollment.id);
  }

  await prisma.enrollment.update({
    where: { id: enrollmentId },
    data: {
      progressPercent,
      overallScore: allModulesComplete ? 100 : null,
      status,
      completedAt,
    },
  });

  return { progressPercent, status };
}

async function issueCertificate(prisma: PrismaClient, enrollmentId: string) {
  const existing = await prisma.certificate.findUnique({ where: { enrollmentId } });
  if (existing) return;

  const enrollment = await prisma.enrollment.findUniqueOrThrow({
    where: { id: enrollmentId },
    include: { course: true, student: true },
  });

  const certNumber = `ELDT-${Date.now()}-${enrollment.studentId.slice(-6).toUpperCase()}`;
  await prisma.certificate.create({
    data: {
      tenantId: enrollment.tenantId,
      schoolId: enrollment.schoolId,
      studentId: enrollment.studentId,
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      certificateNumber: certNumber,
      credentialType: enrollment.course.credentialType,
      finalScore: 100,
    },
  });
}

export async function markModuleComplete(
  prisma: PrismaClient,
  enrollmentId: string,
  moduleId: string,
  tenantId: string,
) {
  const courseModule = await prisma.module.findUniqueOrThrow({
    where: { id: moduleId },
    include: { lessons: true },
  });

  for (const lesson of courseModule.lessons) {
    await prisma.progress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId, lessonId: lesson.id } },
      create: {
        tenantId,
        enrollmentId,
        lessonId: lesson.id,
        state: "completed",
        completedAt: new Date(),
        lastViewedAt: new Date(),
      },
      update: {
        state: "completed",
        completedAt: new Date(),
        lastViewedAt: new Date(),
      },
    });
  }

  return recomputeEnrollmentProgress(prisma, enrollmentId);
}

export async function markLessonViewed(
  prisma: PrismaClient,
  enrollmentId: string,
  lessonId: string,
  tenantId: string,
) {
  const existing = await prisma.progress.findUnique({
    where: { enrollmentId_lessonId: { enrollmentId, lessonId } },
  });
  if (existing?.state === "completed") return;

  await prisma.progress.upsert({
    where: { enrollmentId_lessonId: { enrollmentId, lessonId } },
    create: {
      tenantId,
      enrollmentId,
      lessonId,
      state: "in_progress",
      lastViewedAt: new Date(),
    },
    update: {
      state: "in_progress",
      lastViewedAt: new Date(),
    },
  });
}
