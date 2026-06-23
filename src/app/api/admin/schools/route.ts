import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthUser } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/curriculum/parser";
import { cloneTemplateCoursesToSchool } from "@/lib/curriculum/clone";
import { generateUniqueSignupCode } from "@/lib/school-lookup";
import { formatSignupCode } from "@/lib/signup-code";

export async function GET() {
  const user = await getAuthUser();
  if (!user || user.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const schools = await prisma.school.findMany({
    where: { NOT: { id: "platform-template-school" } },
    include: {
      tenant: true,
      _count: { select: { students: true, courses: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ schools });
}

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user || user.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const schoolName = String(body.schoolName ?? "").trim();
  const instructorName = String(body.instructorName ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "password123");

  if (!schoolName || !instructorName || !email) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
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

  const instructor = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      schoolId: school.id,
      email,
      fullName: instructorName,
      passwordHash: await bcrypt.hash(password, 12),
      role: "INSTRUCTOR",
      status: "active",
    },
  });

  await cloneTemplateCoursesToSchool(prisma, tenant.id, school.id);
  return NextResponse.json(
    { school, instructor, slug, signupCode: formatSignupCode(signupCode) },
    { status: 201 },
  );
}

export async function PATCH(request: Request) {
  const user = await getAuthUser();
  if (!user || user.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const tenantId = String(body.tenantId ?? "");
  const status = body.status as "active" | "suspended" | "trial";

  await prisma.tenant.update({ where: { id: tenantId }, data: { status } });
  return NextResponse.json({ ok: true });
}
