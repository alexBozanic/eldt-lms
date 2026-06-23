import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth/jwt";
import { slugify } from "@/lib/curriculum/parser";
import { cloneTemplateCoursesToSchool } from "@/lib/curriculum/clone";
import { generateUniqueSignupCode } from "@/lib/school-lookup";
import { formatSignupCode } from "@/lib/signup-code";
import type { AuthUser } from "@/lib/auth/types";

export async function POST(request: Request) {
  const body = await request.json();
  const schoolName = String(body.schoolName ?? "").trim();
  const fullName = String(body.fullName ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!schoolName || !fullName || !email || password.length < 8) {
    return NextResponse.json(
      { error: "School name, full name, email, and password (8+ chars) required" },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const baseSlug = slugify(schoolName);
  let slug = baseSlug;
  let attempt = 0;
  while (await prisma.tenant.findUnique({ where: { slug } })) {
    attempt++;
    slug = `${baseSlug}-${attempt}`;
  }

  const tenant = await prisma.tenant.create({
    data: { name: schoolName, slug, status: "active" },
  });
  const signupCode = await generateUniqueSignupCode(prisma);
  const school = await prisma.school.create({
    data: { tenantId: tenant.id, name: schoolName, contactEmail: email, signupCode },
  });

  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      schoolId: school.id,
      email,
      fullName,
      passwordHash: await bcrypt.hash(password, 12),
      role: "SCHOOL_ADMIN",
      status: "active",
    },
  });

  await cloneTemplateCoursesToSchool(prisma, tenant.id, school.id);

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    tenantId: user.tenantId,
    schoolId: user.schoolId,
  };

  const token = await signToken(authUser);
  return NextResponse.json(
    { token, user: authUser, signupCode: formatSignupCode(signupCode) },
    { status: 201 },
  );
}
