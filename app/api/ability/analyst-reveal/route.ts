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
    .select("role, analyst_used_round")
    .eq("player_id", player.id)
    .maybeSingle();
  if (!secret || secret.role !== "analyst") {
    return NextResponse.json(
      { error: "Only an Analyst can do this." },
      { status: 403 },
    );
  }

  const { data: limits } = await sb
    .from("settings")
    .select("analyst_uses_per_round")
    .eq("id", 1)
    .maybeSingle();
  const cap = limits?.analyst_uses_per_round ?? 0;
  const used = secret.analyst_used_round ?? 0;
  if (used >= cap) {
    return NextResponse.json(
      { error: "No reveals left this round." },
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
      { error: "You can only investigate players in your own room." },
      { status: 403 },
    );
  }

  const { data: targetSecret } = await sb
    .from("player_secrets")
    .select("team, role, spy_fake_color")
    .eq("player_id", targetId)
    .maybeSingle();

  // A Spy reveals their chosen fake color (falls back to true team if unset).
  const revealedColor =
    targetSecret?.role === "spy"
      ? (targetSecret.spy_fake_color ?? targetSecret.team)
      : (targetSecret?.team ?? null);

  // Consume one use for this round.
  await sb
    .from("player_secrets")
    .update({ analyst_used_round: used + 1 })
    .eq("player_id", player.id);

  return NextResponse.json({
    ok: true,
    name: `${target.first_name} ${target.last_name}`,
    color: revealedColor,
    usesLeft: Math.max(0, cap - (used + 1)),
  });
}
