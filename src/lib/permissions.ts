import type { UserRole } from "@/generated/prisma/client";
import type { AuthUser } from "./auth/types";

export function isPlatformAdmin(user: AuthUser) {
  return user.role === "PLATFORM_ADMIN";
}

export function isSchoolStaff(user: AuthUser) {
  return user.role === "SCHOOL_ADMIN" || user.role === "INSTRUCTOR";
}

export function isStudent(user: AuthUser) {
  return user.role === "STUDENT";
}

export function canAccessAdmin(user: AuthUser) {
  return isPlatformAdmin(user);
}

export function canAccessDashboard(user: AuthUser) {
  return isSchoolStaff(user);
}

export function canAccessLearn(user: AuthUser) {
  return isStudent(user);
}

export function requireRole(user: AuthUser, roles: UserRole[]) {
  if (!roles.includes(user.role)) {
    throw new Error("Forbidden");
  }
}
