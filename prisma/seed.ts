import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  COURSE_BLUEPRINTS,
  extractLessonContent,
  loadAllModules,
} from "../src/lib/curriculum/parser";
import {
  cleanupLegacyTemplates,
  enrollStudentInCourses,
  PLATFORM_TEMPLATE_SCHOOL_ID,
  refreshAllSchoolCourses,
} from "../src/lib/curriculum/clone";
import { backfillSchoolSignupCodes } from "../src/lib/school-lookup";
import { dedupeSchoolCourses } from "../src/lib/curriculum/cleanup";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function seedPlatformAdmin() {
  const email = process.env.PLATFORM_ADMIN_EMAIL ?? "admin@eldt.local";
  const password = process.env.PLATFORM_ADMIN_PASSWORD ?? "admin123456";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;

  return prisma.user.create({
    data: {
      email,
      fullName: "Platform Administrator",
      passwordHash: await bcrypt.hash(password, 12),
      role: "PLATFORM_ADMIN",
      status: "active",
    },
  });
}

async function seedTemplateCourses(tenantId: string, schoolId: string) {
  const modules = loadAllModules();
  const moduleMap = new Map(modules.map((m) => [m.moduleNum, m]));

  for (const blueprint of COURSE_BLUEPRINTS) {
    await prisma.course.deleteMany({
      where: { schoolId, credentialType: blueprint.credentialType, isTemplate: true },
    });

    const course = await prisma.course.create({
      data: {
        tenantId,
        schoolId,
        title: blueprint.title,
        credentialType: blueprint.credentialType,
        description: blueprint.description,
        passThreshold: 80,
        status: "published",
        isTemplate: true,
      },
    });

    let moduleSequence = 0;
    for (const moduleNum of blueprint.moduleNums) {
      const mod = moduleMap.get(moduleNum);
      if (!mod) continue;
      moduleSequence++;

      const filteredLessons = mod.lessons.filter(
        (l) => !blueprint.lessonFilter || blueprint.lessonFilter(moduleNum, l),
      );
      if (filteredLessons.length === 0) continue;

      const dbModule = await prisma.module.create({
        data: {
          tenantId,
          courseId: course.id,
          code: mod.code,
          title: mod.title,
          description: mod.description,
          sequence: moduleSequence,
          federalUnits: mod.federalUnits,
        },
      });

      let lessonSequence = 0;
      for (const lesson of filteredLessons) {
        lessonSequence++;
        const content = extractLessonContent(moduleNum, lesson.code);

        await prisma.lesson.create({
          data: {
            tenantId,
            moduleId: dbModule.id,
            code: lesson.code,
            title: lesson.title,
            description: lesson.description,
            objectives: lesson.objectives,
            keyConcepts: lesson.keyConcepts,
            estimatedMinutes: lesson.estimatedMinutes,
            content,
            contentRef: `docs/content/${moduleNum}`,
            sequence: lessonSequence,
            federalUnits: lesson.federalUnits,
          },
        });
      }
    }
  }
}

const DEMO_SIGNUP_CODE = "DEMOSCHL";

async function seedDemoSchool() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: "demo-cdl-school" },
    create: {
      name: "Demo CDL School",
      slug: "demo-cdl-school",
      status: "active",
    },
    update: {},
  });

  const school = await prisma.school.upsert({
    where: { id: "demo-school-id" },
    create: {
      id: "demo-school-id",
      tenantId: tenant.id,
      name: "Demo CDL School",
      contactEmail: "contact@demo.cdlschool.com",
      signupCode: DEMO_SIGNUP_CODE,
    },
    update: { signupCode: DEMO_SIGNUP_CODE },
  });

  const instructorEmail = "instructor@demo.cdlschool.com";
  if (!(await prisma.user.findUnique({ where: { email: instructorEmail } }))) {
    await prisma.user.create({
      data: {
        tenantId: tenant.id,
        schoolId: school.id,
        email: instructorEmail,
        fullName: "Demo Instructor",
        passwordHash: await bcrypt.hash("password123", 12),
        role: "INSTRUCTOR",
        status: "active",
      },
    });
  }

  const classACourse = await prisma.course.findFirst({
    where: { schoolId: school.id, credentialType: "class_a", isTemplate: false },
  });

  const studentEmail = "student@demo.cdlschool.com";
  let studentUser = await prisma.user.findUnique({ where: { email: studentEmail } });
  if (!studentUser) {
    studentUser = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        schoolId: school.id,
        email: studentEmail,
        fullName: "Demo Student",
        passwordHash: await bcrypt.hash("password123", 12),
        role: "STUDENT",
        status: "active",
      },
    });
  }

  let student = await prisma.student.findUnique({ where: { userId: studentUser.id } });
  if (!student) {
    student = await prisma.student.create({
      data: {
        tenantId: tenant.id,
        schoolId: school.id,
        userId: studentUser.id,
        firstName: "Demo",
        lastName: "Student",
        email: studentEmail,
      },
    });
  }

  if (classACourse) {
    await enrollStudentInCourses(prisma, {
      tenantId: tenant.id,
      schoolId: school.id,
      studentId: student.id,
      courseIds: [classACourse.id],
    });
  }
}

async function main() {
  console.log("Seeding ELDT LMS...");
  await seedPlatformAdmin();

  await cleanupLegacyTemplates(prisma);

  const platformTenant = await prisma.tenant.upsert({
    where: { slug: "platform" },
    create: { name: "Platform Templates", slug: "platform", status: "active" },
    update: {},
  });
  await prisma.school.upsert({
    where: { id: PLATFORM_TEMPLATE_SCHOOL_ID },
    create: {
      id: PLATFORM_TEMPLATE_SCHOOL_ID,
      tenantId: platformTenant.id,
      name: "Curriculum Templates",
    },
    update: {},
  });
  await seedTemplateCourses(platformTenant.id, PLATFORM_TEMPLATE_SCHOOL_ID);
  await seedDemoSchool();

  console.log("Ensuring signup codes for all schools...");
  await backfillSchoolSignupCodes(prisma);

  console.log("Refreshing all school courses from templates...");
  await refreshAllSchoolCourses(prisma);

  const schools = await prisma.school.findMany({
    where: { NOT: { id: PLATFORM_TEMPLATE_SCHOOL_ID } },
  });
  for (const s of schools) {
    await dedupeSchoolCourses(prisma, s.id);
  }

  // Re-enroll demo student after course refresh wiped enrollments
  const demoSchool = await prisma.school.findUnique({ where: { id: "demo-school-id" } });
  if (demoSchool) {
    const classACourse = await prisma.course.findFirst({
      where: { schoolId: demoSchool.id, credentialType: "class_a", isTemplate: false },
    });
    const student = await prisma.student.findFirst({
      where: { email: "student@demo.cdlschool.com" },
    });
    if (classACourse && student) {
      await enrollStudentInCourses(prisma, {
        tenantId: demoSchool.tenantId,
        schoolId: demoSchool.id,
        studentId: student.id,
        courseIds: [classACourse.id],
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
