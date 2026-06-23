import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

function dedupeCourses<T extends { id: string; credentialType: string; title: string }>(
  courses: T[],
) {
  const seen = new Set<string>();
  return courses.filter((c) => {
    if (seen.has(c.credentialType)) return false;
    seen.add(c.credentialType);
    return true;
  });
}

export async function GET() {
  const user = await getAuthUser();
  if (!user?.schoolId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const courses = await prisma.course.findMany({
    where: { schoolId: user.schoolId, isTemplate: false, status: "published" },
    select: { id: true, title: true, credentialType: true },
    orderBy: { credentialType: "asc" },
  });

  return NextResponse.json({ courses: dedupeCourses(courses) });
}
