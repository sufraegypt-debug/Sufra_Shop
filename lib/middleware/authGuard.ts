import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "sufra-jwt-secret-key-phase1-dev";

export interface TokenPayload {
  userId: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
}

export function signJwtToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

export function verifyJwtToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    return null;
  }
}

export function getAuthUser(req: Request): TokenPayload | null {
  const authHeader = req.headers.get("authorization");
  let token: string | null = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7);
  } else {
    // Check cookies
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

  if (authResult.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: "FORBIDDEN", message: "Admin privileges required." },
      { status: 403 }
    );
  }
  return authResult;
}

export function getCartSession(req: Request): { userId: string | null; sessionId: string | null } {
  const user = getAuthUser(req);
  const sessionId = req.headers.get("x-session-id") || req.headers.get("session-id") || null;

  return {
    userId: user ? user.userId : null,
    sessionId: user ? null : sessionId,
  };
}
