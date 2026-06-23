import type { PrismaClient } from "@/generated/prisma/client";

export const PLATFORM_TEMPLATE_SCHOOL_ID = "platform-template-school";

function lessonCount(template: {
  modules: { lessons: unknown[] }[];
}) {
  return template.modules.reduce((sum, m) => sum + m.lessons.length, 0);
}

export async function cleanupLegacyTemplates(prisma: PrismaClient) {
  await prisma.course.deleteMany({
    where: {
      isTemplate: true,
      NOT: { schoolId: PLATFORM_TEMPLATE_SCHOOL_ID },
    },
  });
}

export async function cloneTemplateCoursesToSchool(
  prisma: PrismaClient,
  tenantId: string,
  schoolId: string,
) {
  const allTemplates = await prisma.course.findMany({
    where: { isTemplate: true, schoolId: PLATFORM_TEMPLATE_SCHOOL_ID },
    include: {
      modules: { include: { lessons: true }, orderBy: { sequence: "asc" } },
    },
  });

  const bestByCredential = new Map<
    string,
    (typeof allTemplates)[0]
  >();
  for (const template of allTemplates) {
    const count = lessonCount(template);
    const existing = bestByCredential.get(template.credentialType);
    if (!existing || count > lessonCount(existing)) {
      bestByCredential.set(template.credentialType, template);
    }
  }

  for (const full of bestByCredential.values()) {
    if (lessonCount(full) === 0) continue;

    const existing = await prisma.course.findFirst({
      where: { schoolId, credentialType: full.credentialType, isTemplate: false },
    });
    if (existing) continue;

    const course = await prisma.course.create({
      data: {
        tenantId,
        schoolId,
        title: full.title,
        credentialType: full.credentialType,
        description: full.description,
        passThreshold: full.passThreshold,
        status: "published",
        isTemplate: false,
      },
    });

    for (const m of full.modules) {
      const nm = await prisma.module.create({
        data: {
          tenantId,
          courseId: course.id,
          code: m.code,
          title: m.title,
          description: m.description,
          sequence: m.sequence,
          federalUnits: m.federalUnits as object,
        },
      });
      for (const l of m.lessons) {
        await prisma.lesson.create({
          data: {
            tenantId,
            moduleId: nm.id,
            code: l.code,
            title: l.title,
            description: l.description,
            objectives: l.objectives as object,
            keyConcepts: l.keyConcepts as object,
            estimatedMinutes: l.estimatedMinutes,
            content: l.content,
            contentRef: l.contentRef,
            sequence: l.sequence,
            federalUnits: l.federalUnits as object,
          },
        });
      }
    }
  }
}

export async function refreshSchoolCoursesFromTemplates(
  prisma: PrismaClient,
  tenantId: string,
  schoolId: string,
) {
  if (schoolId === PLATFORM_TEMPLATE_SCHOOL_ID) return;

  await prisma.enrollment.deleteMany({ where: { schoolId } });
  await prisma.course.deleteMany({
    where: { schoolId, isTemplate: false },
  });
  await cloneTemplateCoursesToSchool(prisma, tenantId, schoolId);
}

export async function refreshAllSchoolCourses(prisma: PrismaClient) {
  const schools = await prisma.school.findMany({
    where: { NOT: { id: PLATFORM_TEMPLATE_SCHOOL_ID } },
  });
  for (const school of schools) {
    await refreshSchoolCoursesFromTemplates(prisma, school.tenantId, school.id);
  }
}

export async function enrollStudentInCourses(
  prisma: PrismaClient,
  params: {
    tenantId: string;
    schoolId: string;
    studentId: string;
    courseIds: string[];
  },
) {
  for (const courseId of params.courseIds) {
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        schoolId: params.schoolId,
        isTemplate: false,
        status: "published",
      },
      include: { modules: { include: { lessons: true } } },
    });
    if (!course) continue;

    const existingForCredential = await prisma.enrollment.findFirst({
      where: {
        studentId: params.studentId,
        status: { in: ["active", "completed"] },
        course: { credentialType: course.credentialType },
      },
    });
    if (existingForCredential) continue;

    const existing = await prisma.enrollment.findFirst({
      where: { studentId: params.studentId, courseId: course.id, status: "active" },
    });
    if (existing) continue;

    const enrollment = await prisma.enrollment.create({
      data: {
        tenantId: params.tenantId,
        schoolId: params.schoolId,
        studentId: params.studentId,
        courseId: course.id,
      },
    });

    for (const lesson of course.modules.flatMap((m) => m.lessons)) {
      await prisma.progress.create({
        data: {
          tenantId: params.tenantId,
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
          state: "not_started",
        },
      });
    }
  }
}
