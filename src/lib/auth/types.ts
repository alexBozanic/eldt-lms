import type { UserRole } from "@/generated/prisma/client";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: string | null;
  schoolId: string | null;
};

export type JwtPayload = AuthUser & {
  iat: number;
  exp: number;
};

export const TOKEN_STORAGE_KEY = "eldt_auth_token";
