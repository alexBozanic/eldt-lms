import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth/jwt";
import { enrollStudentInCourses } from "@/lib/curriculum/clone";
import { formatSignupCode } from "@/lib/signup-code";
import { resolveSchoolFromJoinInput } from "@/lib/school-lookup";
import type { AuthUser } from "@/lib/auth/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const school = await resolveSchoolFromJoinInput(prisma, code);

  if (!school || school.tenant.status === "suspended") {
    return NextResponse.json({ error: "Invalid signup code" }, { status: 404 });
  }

  const allCourses = await prisma.course.findMany({
    where: { schoolId: school.id, isTemplate: false, status: "published" },
    select: { id: true, title: true, credentialType: true, description: true },
    orderBy: { credentialType: "asc" },
  });

  const seen = new Set<string>();
  const courses = allCourses.filter((c) => {
    if (seen.has(c.credentialType)) return false;
    seen.add(c.credentialType);
    return true;
  });

  return NextResponse.json({
    school: {
      name: school.name,
      signupCode: school.signupCode ? formatSignupCode(school.signupCode) : code,
    },
    courses,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const body = await request.json();
  const firstName = String(body.firstName ?? "").trim();
  const lastName = String(body.lastName ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const courseIds = (body.courseIds ?? []) as string[];

  if (!firstName || !lastName || !email || password.length < 8) {
    return NextResponse.json(
      { error: "First name, last name, email, and password (8+ chars) are required" },
      { status: 400 },
    );
  }

  if (courseIds.length === 0) {
    return NextResponse.json({ error: "Select at least one course" }, { status: 400 });
  }

  const school = await resolveSchoolFromJoinInput(prisma, code);
  if (!school || school.tenant.status === "suspended") {
    return NextResponse.json({ error: "Invalid signup code" }, { status: 404 });
  }

  const tenant = school.tenant;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      schoolId: school.id,
      email,
      fullName: `${firstName} ${lastName}`,
      passwordHash: await bcrypt.hash(password, 12),
      role: "STUDENT",
      status: "active",
    },
  });

  const student = await prisma.student.create({
    data: {
      tenantId: tenant.id,
      schoolId: school.id,
      userId: user.id,
      firstName,
      lastName,
      email,
    },
  });

  await enrollStudentInCourses(prisma, {
    tenantId: tenant.id,
    schoolId: school.id,
    studentId: student.id,
    courseIds,
  });

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    tenantId: user.tenantId,
    schoolId: user.schoolId,
  };

  const token = await signToken(authUser);
  return NextResponse.json({ token, user: authUser }, { status: 201 });
}
