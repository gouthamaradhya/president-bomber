import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let body: { action?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const sb = getAdminClient();
  const { data: game } = await sb
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (!game) {
    return NextResponse.json({ error: "No game state." }, { status: 500 });
  }
  if (game.status === "lobby") {
    return NextResponse.json(
      { error: "Start the game first." },
      { status: 409 },
    );
  }

  if (body.action === "start") {
    if (game.current_round >= game.round_count) {
      return NextResponse.json(
        { error: "All rounds are complete. End the game to reveal the winner." },
        { status: 409 },
      );
    }
    const now = new Date();
    const ends = new Date(now.getTime() + game.round_duration_seconds * 1000);
    await sb
      .from("game_state")
      .update({
        status: "in_round",
        current_round: game.current_round + 1,
        round_started_at: now.toISOString(),
        round_ends_at: ends.toISOString(),
      })
      .eq("id", 1);
    // New round => disruptions reset and per-round uses (Analyst reveals,
    // Bodyguard attaches) reset.
    await sb.from("room_state").update({ disrupted: false }).in("room_id", [1, 2]);
    await sb
      .from("player_secrets")
      .update({ analyst_used_round: 0, escort_used_round: 0 })
      .neq("player_id", "00000000-0000-0000-0000-000000000000");
  } else if (body.action === "end") {
    await sb
      .from("game_state")
      .update({
        status: "between_rounds",
        round_started_at: null,
        round_ends_at: null,
      })
      .eq("id", 1);
    // Disruption reverts after the round ends.
    await sb.from("room_state").update({ disrupted: false }).in("room_id", [1, 2]);
  } else {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  const { data: updated } = await sb
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  return NextResponse.json({ ok: true, game: updated });
}
