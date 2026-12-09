import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import {
  ALLOWED_ADMIN_ROLES,
  hasAdminCapability,
  isAdminRole,
  type AdminCapability,
} from "@/lib/admin/roles";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "CRITICAL_SECURITY_ERROR: JWT_SECRET environment variable must be configured in production."
    );
  }
  return "sufra-jwt-secret-key-phase1-dev";
}

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  sv?: number;
}

export function signJwtToken(payload: TokenPayload): string {
  const expiresIn = isAdminRole(payload.role) ? "2h" : "7d";
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyJwtToken(token: string): TokenPayload | null {
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret) as TokenPayload;
  } catch {
    return null;
  }
}

export function getAuthUser(req: Request): TokenPayload | null {
  const authHeader = req.headers.get("authorization");
  let token: string | null = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7);
  } else {
    const cookieHeader = req.headers.get("cookie") || "";
    const match = cookieHeader.match(/sufra_token=([^;]+)/);
    if (match) {
      token = match[1];
    }
  }

  if (!token) return null;
  return verifyJwtToken(token);
}

export function requireAuth(req: Request): TokenPayload | NextResponse {
  const user = getAuthUser(req);
  if (!user) {
    return NextResponse.json(
      { success: false, error: "UNAUTHORIZED", message: "Authentication token required." },
      { status: 401 }
    );
  }
  return user;
}

export function requireAdmin(req: Request): TokenPayload | NextResponse {
  const authResult = requireAuth(req);
  if (authResult instanceof NextResponse) return authResult;

  if (!ALLOWED_ADMIN_ROLES.includes(authResult.role)) {
    return NextResponse.json(
      { success: false, error: "FORBIDDEN", message: "Admin privileges required." },
      { status: 403 }
    );
  }
  return authResult;
}

export interface VerifiedAdminContext {
  userId: string;
  fullName: string;
  email: string;
  role: string;
}

/**
 * Full server-side RBAC + active sessionVersion guard.
 * Enforces role capabilities against current DB user state.
 */
export async function requireAdminAccess(
  req: Request,
  capability: AdminCapability
): Promise<VerifiedAdminContext | NextResponse> {
  const tokenUser = requireAdmin(req);
  if (tokenUser instanceof NextResponse) return tokenUser;

  const { prisma } = await import("@/lib/db/prisma");
  const dbUser = await prisma.user.findUnique({
    where: { id: tokenUser.userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
      sessionVersion: true,
    },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    return NextResponse.json(
      { success: false, error: "UNAUTHORIZED", message: "Admin account is inactive." },
      { status: 401 }
    );
  }

  if (tokenUser.sv !== undefined && tokenUser.sv !== dbUser.sessionVersion) {
    return NextResponse.json(
      {
        success: false,
        error: "SESSION_REVOKED",
        message: "Your session has expired or been signed out everywhere.",
      },
      { status: 401 }
    );
  }

  if (!hasAdminCapability(dbUser.role, capability)) {
    return NextResponse.json(
      {
        success: false,
        error: "FORBIDDEN",
        message: `Role '${dbUser.role}' does not have '${capability}' permission.`,
      },
      { status: 403 }
    );
  }

  return {
    userId: dbUser.id,
    fullName: dbUser.fullName,
    email: dbUser.email,
    role: dbUser.role,
  };
}

export async function requireAdminReAuth(req: Request): Promise<TokenPayload | NextResponse> {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  const passwordConfirm = req.headers.get("x-admin-password");
  if (!passwordConfirm) {
    return NextResponse.json(
      {
        success: false,
        error: "REAUTH_REQUIRED",
        message: "Admin password re-authentication required for destructive actions.",
      },
      { status: 401 }
    );
  }

  const { prisma } = await import("@/lib/db/prisma");
  const bcrypt = (await import("bcryptjs")).default;

  const dbUser = await prisma.user.findUnique({
    where: { id: adminUser.userId },
  });

  if (!dbUser || !dbUser.passwordHash) {
    return NextResponse.json(
      { success: false, error: "INVALID_CREDENTIALS", message: "User credentials not found." },
      { status: 401 }
    );
  }

  const isValidPassword = await bcrypt.compare(passwordConfirm, dbUser.passwordHash);
  if (!isValidPassword) {
    return NextResponse.json(
      { success: false, error: "INVALID_ADMIN_PASSWORD", message: "Invalid admin password provided." },
      { status: 401 }
    );
  }

  return adminUser;
}

export const GUEST_CART_COOKIE_NAME = "sufra_cart_session";

function parseCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function getGuestCartSessionId(req: Request): string | null {
  const headerSession = req.headers.get("x-session-id") || req.headers.get("session-id");
  if (headerSession) return headerSession;
  const cookieHeader = req.headers.get("cookie") || "";
  return parseCookieValue(cookieHeader, GUEST_CART_COOKIE_NAME);
}

export function getCartSession(req: Request): {
  userId: string | null;
  sessionId: string | null;
} {
  const user = getAuthUser(req);
  const sessionId = getGuestCartSessionId(req);
  return {
    userId: user?.userId || null,
    sessionId,
  };
}
