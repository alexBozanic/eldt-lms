import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  console.log("=== TEMPLATE COURSES ===");
  const templates = await prisma.course.findMany({
    where: { isTemplate: true },
    include: { modules: { include: { _count: { select: { lessons: true } } } } },
  });
  for (const course of templates) {
    const lessonCount = course.modules.reduce((a, m) => a + m._count.lessons, 0);
    console.log(`${course.credentialType}: ${course.modules.length} modules, ${lessonCount} lessons`);
  }

  console.log("\n=== SCHOOL COURSES (non-template) ===");
  const schools = await prisma.school.findMany({
    include: {
      tenant: { select: { slug: true } },
      courses: {
        where: { isTemplate: false },
        include: {
          modules: { include: { _count: { select: { lessons: true } } } },
        },
      },
    },
  });

  for (const school of schools) {
    console.log(`\nSchool: ${school.name} (${school.tenant.slug}) id=${school.id}`);
    for (const course of school.courses) {
      const lessonCount = await prisma.lesson.count({
        where: { module: { courseId: course.id } },
      });
      const contentCount = await prisma.lesson.count({
        where: {
          module: { courseId: course.id },
          content: { not: null },
          NOT: { content: "" },
        },
      });
      console.log(
        `  ${course.credentialType}: ${course.modules.length} modules, ${lessonCount} lessons, ${contentCount} with content`,
      );
    }
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
