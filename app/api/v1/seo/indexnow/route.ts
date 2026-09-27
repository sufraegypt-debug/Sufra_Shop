import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const urlList: string[] = body.urlList || [SITE_URL];

    const host = new URL(SITE_URL).hostname;
    const key = process.env.INDEXNOW_KEY || "sufra-indexnow-key";

    // Send payload to IndexNow endpoint (bing.com / api.indexnow.org)
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${SITE_URL}/${key}.txt`,
        urlList,
      }),
    });

    return NextResponse.json({
      success: true,
      status: res.status,
      message: "IndexNow notification dispatched.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed IndexNow dispatch." },
      { status: 500 }
    );
  }
}
