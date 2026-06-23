import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { formatSignupCode } from "@/lib/signup-code";

export async function GET() {
  const user = await getAuthUser();
  if (!user || (user.role !== "INSTRUCTOR" && user.role !== "SCHOOL_ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!user.schoolId) {
    return NextResponse.json({ error: "No school context" }, { status: 403 });
  }

  const school = await prisma.school.findUnique({
    where: { id: user.schoolId },
  });

  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });
  if (!school.signupCode) {
    return NextResponse.json({ error: "School signup code not configured" }, { status: 500 });
  }

  return NextResponse.json({
    school: {
      id: school.id,
      name: school.name,
      signupCode: formatSignupCode(school.signupCode),
    },
  });
}
