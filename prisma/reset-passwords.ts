import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const password = process.env.RESET_PASSWORD ?? "password123";
  const hash = await bcrypt.hash(password, 12);
  const result = await prisma.user.updateMany({ data: { passwordHash: hash } });
  console.log(`Reset ${result.count} user passwords to default.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
