import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { defaultRoleCounts } from "@/lib/game/roles";

export const dynamic = "force-dynamic";

/**
 * Sanitized state for the projector dashboard shown to players. It deliberately
 * OMITS every secret: a player's team, role, spy fake colour, bodyguard
 * attachments, and even a leader's team. Only public facts (name, room, and a
 * neutral "leader" flag) are returned, so nothing sensitive ever reaches this
 * client — not even in the raw network response.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const sb = getAdminClient();

  const [{ data: players }, { data: settings }, { data: game }, { data: rooms }] =
    await Promise.all([
      sb
        .from("players")
        .select("id, first_name, last_name, room_id, is_leader, is_admin")
        .order("first_name"),
      sb.from("settings").select("*").eq("id", 1).maybeSingle(),
      sb.from("game_state").select("*").eq("id", 1).maybeSingle(),
      sb.from("room_state").select("room_id, disrupted"),
    ]);

  // Hosts (admins) are never players.
  const hosts = (players ?? [])
    .filter((p) => p.is_admin)
    .map((p) => `${p.first_name} ${p.last_name}`);

  const publicPlayers = (players ?? [])
    .filter((p) => !p.is_admin)
    .map((p) => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      room_id: p.room_id,
      is_leader: p.is_leader,
    }));

  return NextResponse.json({
    players: publicPlayers,
    hosts,
    settings,
    game,
    rooms: rooms ?? [],
    suggestedCounts: defaultRoleCounts(publicPlayers.length),
    playerCount: publicPlayers.length,
  });
}
