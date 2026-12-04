import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const cors = { "Access-Control-Allow-Origin": "*" };

export async function GET() {
  const startedAt = Date.now();
  try {
    // Lightweight query to verify database connectivity
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() },
      { status: 200, headers: cors },
    );
  } catch (error) {
    console.error("[Health] Database check failed:", error);
    // The driver's message can carry the database host, so it goes to the log, not the response.
    return NextResponse.json(
      { status: "error", database: "down", timestamp: new Date().toISOString(), latencyMs: Date.now() - startedAt },
      { status: 503, headers: cors },
    );
  }
}

// HEAD is often used by load balancers / uptime monitors
export async function HEAD() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return new NextResponse(null, { status: 200 });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}
