import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { computeReveal } from "@/lib/server/reveal";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const sb = getAdminClient();
  const reveal = await computeReveal();

  await sb
    .from("game_state")
    .update({
      status: "ended",
      winner: reveal.winner,
      revealed: true,
      round_started_at: null,
      round_ends_at: null,
    })
    .eq("id", 1);

  return NextResponse.json({ ok: true, reveal });
}
