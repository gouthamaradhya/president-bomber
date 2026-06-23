import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { computeReveal } from "@/lib/server/reveal";

export const dynamic = "force-dynamic";

/** Public after the game ends: the winner + who held the key roles. */
export async function GET() {
  let sb;
  try {
    sb = getAdminClient();
  } catch {
    return NextResponse.json({ revealed: false });
  }

  const { data: game } = await sb
    .from("game_state")
    .select("status, revealed")
    .eq("id", 1)
    .maybeSingle();

  if (!game || game.status !== "ended" || !game.revealed) {
    return NextResponse.json({ revealed: false });
  }

  const reveal = await computeReveal();
  return NextResponse.json({ revealed: true, reveal });
}
