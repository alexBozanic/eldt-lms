import { NextResponse } from "next/server";
import { getAuthUser, AuthError } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { enrollStudentInCourses } from "@/lib/curriculum/clone";

const CREDENTIAL_ORDER = [
  "class_a",
  "class_b",
  "class_a_upgrade",
  "passenger",
  "school_bus",
  "hazmat",
] as const;

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const student = await prisma.student.findUnique({ where: { userId: user.id } });
    if (!student) return NextResponse.json({ error: "Student profile not found" }, { status: 404 });

    const allCourses = await prisma.course.findMany({
      where: { schoolId: student.schoolId, isTemplate: false, status: "published" },
      select: {
        id: true,
        title: true,
        credentialType: true,
        description: true,
        modules: {
          orderBy: { sequence: "asc" },
          include: { lessons: { orderBy: { sequence: "asc" } } },
        },
      },
    });

    const seen = new Set<string>();
    const courses = allCourses
      .filter((c) => {
        if (seen.has(c.credentialType)) return false;
        seen.add(c.credentialType);
        return true;
      })
      .sort(
        (a, b) =>
          CREDENTIAL_ORDER.indexOf(a.credentialType as (typeof CREDENTIAL_ORDER)[number]) -
          CREDENTIAL_ORDER.indexOf(b.credentialType as (typeof CREDENTIAL_ORDER)[number]),
      );

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: student.id, status: { in: ["active", "completed"] } },
      include: { progress: true, certificate: true, course: { select: { credentialType: true } } },
      orderBy: { enrolledAt: "desc" },
    });

    const enrollmentByCredential = new Map<string, (typeof enrollments)[0]>();
    for (const e of enrollments) {
      const cred = e.course.credentialType;
      if (!enrollmentByCredential.has(cred)) {
        enrollmentByCredential.set(cred, e);
      }
    }

    const courseViews = courses.map((course) => {
      const enrollment = enrollmentByCredential.get(course.credentialType) ?? null;
      return {
        course,
        enrollment: enrollment
          ? {
              id: enrollment.id,
              status: enrollment.status,
              progressPercent: Number(enrollment.progressPercent),
              progress: enrollment.progress,
            }
          : null,
      };
    });

    return NextResponse.json({ courseViews, student });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const student = await prisma.student.findUnique({ where: { userId: user.id } });
  if (!student) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  await enrollStudentInCourses(prisma, {
    tenantId: student.tenantId,
    schoolId: student.schoolId,
    studentId: student.id,
    courseIds: [String(body.courseId ?? "")],
  });

  return NextResponse.json({ ok: true });
}
