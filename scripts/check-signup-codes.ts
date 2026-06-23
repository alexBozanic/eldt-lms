import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const schools = await prisma.school.findMany({
    where: { NOT: { id: "platform-template-school" } },
    select: { id: true, name: true, signupCode: true, tenant: { select: { slug: true } } },
  });
  console.log(JSON.stringify(schools, null, 2));
}

main().finally(() => prisma.$disconnect());
