import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { markModuleComplete } from "@/lib/progress";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthUser();
  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: moduleId } = await params;
  const body = await _request.json();
  const enrollmentId = String(body.enrollmentId ?? "");

  const student = await prisma.student.findUnique({ where: { userId: user.id } });
  if (!student) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const enrollment = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, studentId: student.id },
  });
  if (!enrollment) return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });

  const result = await markModuleComplete(
    prisma,
    enrollment.id,
    moduleId,
    enrollment.tenantId,
  );
  return NextResponse.json(result);
}
