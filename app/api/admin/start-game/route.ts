import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { assignRolesAndRooms } from "@/lib/game/roles";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const sb = getAdminClient();

  const { data: players } = await sb.from("players").select("id, is_admin");
  const ids = (players ?? []).filter((p) => !p.is_admin).map((p) => p.id);
  const adminIds = (players ?? []).filter((p) => p.is_admin).map((p) => p.id);
  if (ids.length < 2) {
    return NextResponse.json(
      { error: "Need at least 2 non-host players to start." },
      { status: 409 },
    );
  }

  const { data: settings } = await sb
    .from("settings")
    .select("spy, escort, analyst, disruptor")
    .eq("id", 1)
    .maybeSingle();
  const counts = {
    spy: settings?.spy ?? 0,
    escort: settings?.escort ?? 0,
    analyst: settings?.analyst ?? 0,
    disruptor: settings?.disruptor ?? 0,
  };

  const assignments = assignRolesAndRooms(ids, counts);

  // Write secrets in one batch.
  await sb.from("player_secrets").upsert(
    assignments.map((a) => ({
      player_id: a.playerId,
      team: a.team,
      role: a.role,
      spy_fake_color: null,
      analyst_used_round: 0,
      escort_used_round: 0,
      disruptor_used_game: 0,
    })),
  );

  // Update each player's room + leader designation.
  await Promise.all(
    assignments.map((a) =>
      sb
        .from("players")
        .update({
          room_id: a.room,
          is_leader: a.isLeader,
          leader_team: a.leaderTeam,
        })
        .eq("id", a.playerId),
    ),
  );

  // Hosts are never players: clear any room/leader/role they may have.
  if (adminIds.length > 0) {
    await sb
      .from("players")
      .update({ room_id: null, is_leader: false, leader_team: null })
      .in("id", adminIds);
    await sb
      .from("player_secrets")
      .upsert(
        adminIds.map((id) => ({
          player_id: id,
          team: null,
          role: "none",
          spy_fake_color: null,
          analyst_used_round: 0,
          escort_used_round: 0,
          disruptor_used_game: 0,
        })),
      );
  }

  // Clear attachments and disruptions from any previous game.
  await sb.from("escort_attachments").delete().neq("escort_player_id", "00000000-0000-0000-0000-000000000000");
  await sb.from("room_state").update({ disrupted: false }).in("room_id", [1, 2]);

  await sb
    .from("game_state")
    .update({
      status: "between_rounds",
      current_round: 0,
      winner: null,
      revealed: false,
      round_started_at: null,
      round_ends_at: null,
    })
    .eq("id", 1);

  return NextResponse.json({ ok: true, assigned: assignments.length });
}
