import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, UserRole } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  const fullName = process.env.PLATFORM_ADMIN_NAME?.trim() || "Platform Admin";

  if (!email || !password) {
    console.error("Set PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD in the environment.");
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("PLATFORM_ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (existing.role !== UserRole.PLATFORM_ADMIN) {
      console.error(`User ${email} exists but is not a platform admin (role: ${existing.role}).`);
      process.exit(1);
    }
    await prisma.user.update({
      where: { email },
      data: { fullName, passwordHash, tenantId: null, role: UserRole.PLATFORM_ADMIN, status: "active" },
    });
    console.log(`Updated platform admin: ${email}`);
    return;
  }

  await prisma.user.create({
    data: {
      email,
      fullName,
      passwordHash,
      role: UserRole.PLATFORM_ADMIN,
      tenantId: null,
      status: "active",
    },
  });

  console.log(`Created platform admin: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
