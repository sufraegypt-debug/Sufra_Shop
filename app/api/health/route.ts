import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const startTime = performance.now();
  try {
    const userCount = await prisma.user.count();
    const productCount = await prisma.product.count();
    const endTime = performance.now();
    const queryDurationMs = Math.round(endTime - startTime);

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        queryDurationMs,
        stats: {
          userCount,
          productCount,
        },
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
      },
      { status: 200 }
    );
  } catch (error: any) {
    const endTime = performance.now();
    const queryDurationMs = Math.round(endTime - startTime);

    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        queryDurationMs,
        error: error.message || "Failed to query database",
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
      },
      { status: 500 }
    );
  }
}
