import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * Reset the game.
 *  - default (soft): return to the lobby, keeping registered players.
 *  - { hard: true }: wipe ALL registered players and game data for a brand new
 *    game. Host (admin) accounts are kept so the dashboard stays logged in.
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let hard = false;
  try {
    const body = await request.json();
    hard = !!body?.hard;
  } catch {
    // no body => soft reset
  }

  const sb = getAdminClient();

  if (hard) {
    // Deleting players cascades to their auth / secrets / attachments.
    await sb.from("players").delete().eq("is_admin", false);
    await sb
      .from("players")
      .update({ room_id: null, is_leader: false, leader_team: null })
      .eq("is_admin", true);
    await sb
      .from("player_secrets")
      .update({
        team: null,
        role: "none",
        spy_fake_color: null,
        analyst_used_round: 0,
        escort_used_round: 0,
        disruptor_used_game: 0,
      })
      .neq("player_id", ZERO_UUID);
  } else {
    await sb
      .from("players")
      .update({ room_id: null, is_leader: false, leader_team: null })
      .neq("id", ZERO_UUID);
    await sb
      .from("player_secrets")
      .update({
        team: null,
        role: "none",
        spy_fake_color: null,
        analyst_used_round: 0,
        escort_used_round: 0,
        disruptor_used_game: 0,
      })
      .neq("player_id", ZERO_UUID);
  }

  await sb.from("escort_attachments").delete().neq("escort_player_id", ZERO_UUID);
  await sb.from("room_state").update({ disrupted: false }).in("room_id", [1, 2]);
  await sb
    .from("game_state")
    .update({
      status: "lobby",
      current_round: 0,
      winner: null,
      revealed: false,
      round_started_at: null,
      round_ends_at: null,
    })
    .eq("id", 1);

  return NextResponse.json({ ok: true });
}
