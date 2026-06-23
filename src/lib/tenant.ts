import type { AuthUser } from "./auth/types";
import { AuthError } from "./auth/server";

export function assertTenantScope(user: AuthUser, tenantId: string) {
  if (user.role === "PLATFORM_ADMIN") return;
  if (user.tenantId !== tenantId) {
    throw new AuthError("Forbidden: tenant mismatch", 403);
  }
}

export function tenantFilter(user: AuthUser): { tenantId?: string } {
  if (user.role === "PLATFORM_ADMIN") return {};
  if (!user.tenantId) throw new AuthError("No tenant context", 403);
  return { tenantId: user.tenantId };
}

export function schoolFilter(user: AuthUser): { schoolId?: string } {
  if (user.role === "PLATFORM_ADMIN") return {};
  if (user.role === "STUDENT" || isSchoolScoped(user)) {
    if (!user.schoolId) throw new AuthError("No school context", 403);
    return { schoolId: user.schoolId };
  }
  return {};
}

function isSchoolScoped(user: AuthUser) {
  return user.role === "SCHOOL_ADMIN" || user.role === "INSTRUCTOR";
}
