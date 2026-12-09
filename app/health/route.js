import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await pool.query("SELECT NOW() AS server_time");
    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        timestamp: result.rows[0]?.server_time,
      },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message: error.message,
      },
      { status: 500 },
    );
  }
}
