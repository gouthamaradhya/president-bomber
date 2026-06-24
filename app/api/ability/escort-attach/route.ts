import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPlayerByToken, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const player = await getPlayerByToken(tokenFromRequest(request));
  if (!player) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let body: { targetPlayerId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const targetId = body.targetPlayerId;
  if (!targetId) {
    return NextResponse.json({ error: "Pick a player." }, { status: 400 });
  }
  if (targetId === player.id) {
    return NextResponse.json(
      { error: "You cannot protect yourself." },
      { status: 400 },
    );
  }

  const sb = getAdminClient();

  const { data: game } = await sb
    .from("game_state")
    .select("status")
    .eq("id", 1)
    .maybeSingle();
  if (!game || game.status !== "in_round") {
    return NextResponse.json(
      { error: "Abilities are only active during a round." },
      { status: 409 },
    );
  }

  const { data: secret } = await sb
    .from("player_secrets")
    .select("role, team, escort_used_round")
    .eq("player_id", player.id)
    .maybeSingle();
  if (!secret || secret.role !== "escort") {
    return NextResponse.json(
      { error: "Only a Bodyguard can do this." },
      { status: 403 },
    );
  }

  const { data: limits } = await sb
    .from("settings")
    .select("escort_uses_per_round")
    .eq("id", 1)
    .maybeSingle();
  const cap = limits?.escort_uses_per_round ?? 0;
  const used = secret.escort_used_round ?? 0;
  if (used >= cap) {
    return NextResponse.json(
      { error: "No attach attempts left this round." },
      { status: 409 },
    );
  }

  if (player.room_id) {
    const { data: rs } = await sb
      .from("room_state")
      .select("disrupted")
      .eq("room_id", player.room_id)
      .maybeSingle();
    if (rs?.disrupted) {
      return NextResponse.json(
        { error: "Your room is disrupted - abilities are disabled." },
        { status: 409 },
      );
    }
  }

  const { data: target } = await sb
    .from("players")
    .select("id, first_name, last_name, room_id")
    .eq("id", targetId)
    .maybeSingle();
  if (!target) {
    return NextResponse.json({ error: "Player not found." }, { status: 404 });
  }
  if (target.room_id !== player.room_id) {
    return NextResponse.json(
      { error: "You can only protect players in your own room." },
      { status: 403 },
    );
  }

  // Any attach attempt at a valid in-room target costs one use this round —
  // even a forbidden VIP. This is what stops a Bodyguard from spamming attach
  // to probe who the rival President/Bomber is.
  await sb
    .from("player_secrets")
    .update({ escort_used_round: used + 1 })
    .eq("player_id", player.id);

  const { data: targetSecret } = await sb
    .from("player_secrets")
    .select("role")
    .eq("player_id", targetId)
    .maybeSingle();

  // Constraint: a Red Bodyguard can't protect the President; a Blue Bodyguard
  // can't protect the Bomber. The error stays vague on purpose so it doesn't
  // leak that the target is the rival VIP — players have to figure it out.
  const forbidden =
    (secret.team === "red" && targetSecret?.role === "president") ||
    (secret.team === "blue" && targetSecret?.role === "bomber");
  if (forbidden) {
    return NextResponse.json(
      { error: "You can't protect this player." },
      { status: 403 },
    );
  }

  await sb.from("escort_attachments").upsert({
    escort_player_id: player.id,
    target_player_id: targetId,
    active: true,
    updated_at: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    targetName: `${target.first_name} ${target.last_name}`,
  });
}
