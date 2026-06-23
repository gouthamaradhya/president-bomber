import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPlayerByToken, isAdminEmail, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let sb;
  try {
    sb = getAdminClient();
  } catch {
    return NextResponse.json(
      { error: "Server is not configured.", configured: false },
      { status: 200 },
    );
  }

  const { data: game } = await sb
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const player = await getPlayerByToken(tokenFromRequest(request));
  if (!player) {
    return NextResponse.json({ configured: true, player: null, game });
  }

  const isAdmin = isAdminEmail(player.email);

  // Self-heal: ensure host accounts are flagged so they're excluded from play.
  if (isAdmin) {
    await sb
      .from("players")
      .update({ is_admin: true })
      .eq("id", player.id)
      .eq("is_admin", false);
  }

  let secret: {
    team: string | null;
    role: string;
    spy_fake_color: string | null;
  } | null = null;
  let escortTargetName: string | null = null;
  let roomDisrupted = false;

  if (game && game.status !== "lobby") {
    const { data: s } = await sb
      .from("player_secrets")
      .select("team, role, spy_fake_color")
      .eq("player_id", player.id)
      .maybeSingle();
    secret = s ?? { team: null, role: "none", spy_fake_color: null };

    if (secret.role === "escort") {
      const { data: att } = await sb
        .from("escort_attachments")
        .select("target_player_id")
        .eq("escort_player_id", player.id)
        .eq("active", true)
        .maybeSingle();
      if (att?.target_player_id) {
        const { data: tp } = await sb
          .from("players")
          .select("first_name, last_name")
          .eq("id", att.target_player_id)
          .maybeSingle();
        if (tp) escortTargetName = `${tp.first_name} ${tp.last_name}`;
      }
    }

    if (player.room_id) {
      const { data: rs } = await sb
        .from("room_state")
        .select("disrupted")
        .eq("room_id", player.room_id)
        .maybeSingle();
      roomDisrupted = !!rs?.disrupted;
    }
  }

  return NextResponse.json({
    configured: true,
    isAdmin,
    player: {
      id: player.id,
      first_name: player.first_name,
      last_name: player.last_name,
      room_id: player.room_id,
      is_leader: player.is_leader,
      leader_team: player.leader_team,
    },
    secret,
    escortTargetName,
    roomDisrupted,
    game,
  });
}
