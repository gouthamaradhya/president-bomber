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

  const [{ data: game }, { data: limits }] = await Promise.all([
    sb.from("game_state").select("*").eq("id", 1).maybeSingle(),
    // Ability limits are plain game config (the host announces them anyway) and
    // are surfaced to every player so the in-app rules quote real numbers.
    sb
      .from("settings")
      .select(
        "escort, analyst_uses_per_round, escort_uses_per_round, disruptor_uses_per_game",
      )
      .eq("id", 1)
      .maybeSingle(),
  ]);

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
  const abilityUses: {
    analystLeft: number | null;
    disruptorLeft: number | null;
    bodyguardLeft: number | null;
  } = {
    analystLeft: null,
    disruptorLeft: null,
    bodyguardLeft: null,
  };

  if (game && game.status !== "lobby") {
    const { data: s } = await sb
      .from("player_secrets")
      .select(
        "team, role, spy_fake_color, analyst_used_round, escort_used_round, disruptor_used_game",
      )
      .eq("player_id", player.id)
      .maybeSingle();
    const full = s ?? {
      team: null,
      role: "none",
      spy_fake_color: null,
      analyst_used_round: 0,
      escort_used_round: 0,
      disruptor_used_game: 0,
    };
    secret = {
      team: full.team,
      role: full.role,
      spy_fake_color: full.spy_fake_color,
    };

    // Remaining ability uses (only meaningful for analyst / disruptor / escort).
    if (
      full.role === "analyst" ||
      full.role === "disruptor" ||
      full.role === "escort"
    ) {
      if (full.role === "analyst") {
        const cap = limits?.analyst_uses_per_round ?? 0;
        abilityUses.analystLeft = Math.max(
          0,
          cap - (full.analyst_used_round ?? 0),
        );
      } else if (full.role === "escort") {
        const cap = limits?.escort_uses_per_round ?? 0;
        abilityUses.bodyguardLeft = Math.max(
          0,
          cap - (full.escort_used_round ?? 0),
        );
      } else {
        const cap = limits?.disruptor_uses_per_game ?? 0;
        abilityUses.disruptorLeft = Math.max(
          0,
          cap - (full.disruptor_used_game ?? 0),
        );
      }
    }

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

    // Disruption only applies to the player's own room, and only while a round
    // is actually live (it is cleared whenever a round starts/ends).
    if (player.room_id && game.status === "in_round") {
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
    abilityUses,
    limits: {
      analystUsesPerRound: limits?.analyst_uses_per_round ?? null,
      bodyguardUsesPerRound: limits?.escort_uses_per_round ?? null,
      disruptorUsesPerGame: limits?.disruptor_uses_per_game ?? null,
      bodyguardsPerTeam: limits?.escort ?? null,
    },
    game,
  });
}
