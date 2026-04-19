import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { error } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });

    if (error) {
      throw error;
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Supabase connection is healthy.",
        checkedAt: new Date().toISOString(),
      },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Supabase connection failed.",
        error: error instanceof Error ? error.message : "Unknown error",
        checkedAt: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}
