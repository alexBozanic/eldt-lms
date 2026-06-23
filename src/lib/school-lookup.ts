import type { PrismaClient } from "@/generated/prisma/client";
import { PLATFORM_TEMPLATE_SCHOOL_ID } from "@/lib/curriculum/clone";
import { generateSignupCode, normalizeSignupCode } from "@/lib/signup-code";

export async function generateUniqueSignupCode(prisma: PrismaClient): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const code = generateSignupCode();
    const existing = await prisma.school.findUnique({ where: { signupCode: code } });
    if (!existing) return code;
  }
  throw new Error("Could not generate a unique signup code");
}

export async function resolveSchoolFromJoinInput(
  prisma: PrismaClient,
  rawInput: string,
) {
  const normalized = normalizeSignupCode(rawInput);
  if (!normalized) return null;

  const byCode = await prisma.school.findUnique({
    where: { signupCode: normalized },
    include: { tenant: true },
  });
  if (byCode) return byCode;

  // Legacy: tenant slug URLs from before signup codes
  const slug = rawInput.trim().toLowerCase();
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    include: { schools: { take: 1 } },
  });
  if (!tenant?.schools[0]) return null;

  return prisma.school.findUnique({
    where: { id: tenant.schools[0].id },
    include: { tenant: true },
  });
}

export async function backfillSchoolSignupCodes(prisma: PrismaClient) {
  const schools = await prisma.school.findMany({
    where: {
      signupCode: null,
      NOT: { id: PLATFORM_TEMPLATE_SCHOOL_ID },
    },
  });
  for (const school of schools) {
    const signupCode = await generateUniqueSignupCode(prisma);
    await prisma.school.update({ where: { id: school.id }, data: { signupCode } });
  }
}
