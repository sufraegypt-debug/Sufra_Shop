import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";

const SubscribeSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validated = SubscribeSchema.parse(body);

    const subscriber = await prisma.newsletterSubscriber.upsert({
      where: { email: validated.email.toLowerCase() },
      update: { isActive: true },
      create: {
        email: validated.email.toLowerCase(),
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Subscribed to Sufra newsletter successfully.",
      data: subscriber,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to subscribe to newsletter." },
      { status: 500 }
    );
  }
}
