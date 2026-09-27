import { prisma } from "@/lib/db/prisma";
import { signJwtToken, TokenPayload } from "@/lib/middleware/authGuard";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

export const GoogleAuthSchema = z.object({
  idToken: z.string().min(1, "Google ID token is required"),
  // Optional test payload override for test environment
  mockProfile: z
    .object({
      googleId: z.string(),
      email: z.string().email(),
      emailVerified: z.boolean(),
      name: z.string(),
    })
    .optional(),
});

export async function verifyGoogleIdToken(
  idToken: string,
  mockProfile?: GoogleProfile
): Promise<GoogleProfile> {
  // Gated Mock Verification - strictly prohibited outside NODE_ENV === "test"
  if (idToken.startsWith("mock_google_token_") || mockProfile) {
    if (process.env.NODE_ENV !== "test") {
      throw new Error(
        "CRITICAL_SECURITY_ERROR: Mock Google verifier is strictly prohibited outside NODE_ENV === 'test'"
      );
    }

    if (mockProfile) return mockProfile;

    return {
      googleId: `google_sub_${idToken.replace("mock_google_token_", "")}`,
      email: `${idToken.replace("mock_google_token_", "")}@gmail.com`,
      emailVerified: true,
      name: "Mock Google User",
    };
  }

  // Live OAuth2 ID Token Verification
  try {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new Error("MISSING_GOOGLE_CLIENT_ID: NEXT_PUBLIC_GOOGLE_CLIENT_ID environment variable is not configured");
    }

    const client = new OAuth2Client(clientId);

    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw new Error("INVALID_GOOGLE_TOKEN_PAYLOAD");
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: payload.email_verified === true,
      name: payload.name || payload.email.split("@")[0],
      picture: payload.picture,
    };
  } catch (error: any) {
    throw new Error(`INVALID_GOOGLE_TOKEN: ${error.message}`);
  }
}

export async function findOrCreateGoogleUser(profile: GoogleProfile) {
  // 1. Search by googleId
  let user = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
  });

  if (user) {
    return user;
  }

  // 2. Search by email
  const existingByEmail = await prisma.user.findUnique({
    where: { email: profile.email.toLowerCase() },
  });

  if (existingByEmail) {
    // Reject auto-linking if Google email is not verified
    if (!profile.emailVerified) {
      throw new Error("UNVERIFIED_GOOGLE_EMAIL_REJECTED");
    }

    // Link Google account to existing user account
    return await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        googleId: profile.googleId,
        authProvider: "GOOGLE",
        emailVerified: true,
      },
    });
  }

  // 3. Create new user with Google auth
  return await prisma.user.create({
    data: {
      email: profile.email.toLowerCase(),
      fullName: profile.name,
      googleId: profile.googleId,
      authProvider: "GOOGLE",
      emailVerified: profile.emailVerified,
      passwordHash: null,
      role: "CUSTOMER",
    },
  });
}

export async function authenticateWithGoogle(input: z.infer<typeof GoogleAuthSchema>) {
  const validated = GoogleAuthSchema.parse(input);
  const profile = await verifyGoogleIdToken(validated.idToken, validated.mockProfile);
  const user = await findOrCreateGoogleUser(profile);

  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  const token = signJwtToken(payload);

  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      authProvider: user.authProvider,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    },
    token,
  };
}
