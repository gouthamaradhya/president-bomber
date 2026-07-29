import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Public, non-secret numbers used by the in-app rules (round length, role
 * counts, ability limits) so the rules always match the host's settings. It
 * contains nothing about any individual player, which is why it needs no
 * session: the register screen shows the rules before you have one.
 */
export async function GET() {
  let sb;
  try {
    sb = getAdminClient();
  } catch {
    return NextResponse.json({ configured: false });
  }

  const [{ data: settings }, { data: game }] = await Promise.all([
    sb
      .from("settings")
      .select(
        "escort, analyst_uses_per_round, escort_uses_per_round, disruptor_uses_per_game",
      )
      .eq("id", 1)
      .maybeSingle(),
    sb
      .from("game_state")
      .select("round_count, round_duration_seconds")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return NextResponse.json({
    configured: true,
    roundCount: game?.round_count ?? null,
    roundMinutes: game?.round_duration_seconds
      ? Math.round(game.round_duration_seconds / 60)
      : null,
    analystUsesPerRound: settings?.analyst_uses_per_round ?? null,
    bodyguardUsesPerRound: settings?.escort_uses_per_round ?? null,
    disruptorUsesPerGame: settings?.disruptor_uses_per_game ?? null,
    bodyguardsPerTeam: settings?.escort ?? null,
  });
}
