import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { defaultRoleCounts } from "@/lib/game/roles";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  // This is the secret-bearing state (teams, roles, attachments). When a
  // super-admin password is configured it must be supplied, so this data can
  // never be fetched from the projector dashboard or by a curious bystander.
  const superPw = (process.env.SUPER_ADMIN_PASSWORD || "").trim();
  if (superPw && request.headers.get("x-super-password") !== superPw) {
    return NextResponse.json(
      { error: "Super admin password required.", needsPassword: true },
      { status: 401 },
    );
  }

  const sb = getAdminClient();

  const [{ data: players }, { data: secrets }, { data: attachments }, { data: settings }, { data: game }, { data: rooms }] =
    await Promise.all([
      sb.from("players").select("id, first_name, last_name, room_id, is_leader, leader_team, is_admin").order("first_name"),
      sb.from("player_secrets").select("player_id, team, role, spy_fake_color"),
      sb.from("escort_attachments").select("escort_player_id, target_player_id, active"),
      sb.from("settings").select("*").eq("id", 1).maybeSingle(),
      sb.from("game_state").select("*").eq("id", 1).maybeSingle(),
      sb.from("room_state").select("room_id, disrupted"),
    ]);

  const secretMap = new Map(
    (secrets ?? []).map((s) => [s.player_id, s]),
  );
  const attachMap = new Map<string, string>();
  for (const a of attachments ?? []) {
    if (a.active && a.target_player_id) {
      attachMap.set(a.escort_player_id, a.target_player_id);
    }
  }

  // Hosts (admins) are never players.
  const hosts = (players ?? [])
    .filter((p) => p.is_admin)
    .map((p) => `${p.first_name} ${p.last_name}`);

  const fullPlayers = (players ?? [])
    .filter((p) => !p.is_admin)
    .map((p) => {
      const s = secretMap.get(p.id);
      return {
        id: p.id,
        name: `${p.first_name} ${p.last_name}`,
        room_id: p.room_id,
        is_leader: p.is_leader,
        leader_team: p.leader_team,
        team: s?.team ?? null,
        role: s?.role ?? "none",
        spy_fake_color: s?.spy_fake_color ?? null,
        attached_to: attachMap.get(p.id) ?? null,
      };
    });

  return NextResponse.json({
    players: fullPlayers,
    hosts,
    settings,
    game,
    rooms: rooms ?? [],
    suggestedCounts: defaultRoleCounts(fullPlayers.length),
    playerCount: fullPlayers.length,
  });
}
