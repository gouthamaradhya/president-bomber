import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPlayerByToken, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const player = await getPlayerByToken(tokenFromRequest(request));
  if (!player) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const sb = getAdminClient();

  const { data: game } = await sb
    .from("game_state")
    .select("status")
    .eq("id", 1)
    .maybeSingle();
  if (!game || game.status !== "in_round") {
    return NextResponse.json(
      { error: "You can only disrupt during a round." },
      { status: 409 },
    );
  }

  const { data: secret } = await sb
    .from("player_secrets")
    .select("role, disruptor_used_game")
    .eq("player_id", player.id)
    .maybeSingle();
  if (!secret || secret.role !== "disruptor") {
    return NextResponse.json(
      { error: "Only a Disruptor can do this." },
      { status: 403 },
    );
  }

  if (!player.room_id) {
    return NextResponse.json(
      { error: "You are not assigned to a room." },
      { status: 409 },
    );
  }

  const { data: limits } = await sb
    .from("settings")
    .select("disruptor_uses_per_game")
    .eq("id", 1)
    .maybeSingle();
  const cap = limits?.disruptor_uses_per_game ?? 0;
  const used = secret.disruptor_used_game ?? 0;
  if (used >= cap) {
    return NextResponse.json(
      { error: "No disrupts left this game." },
      { status: 409 },
    );
  }

  const { data: rs } = await sb
    .from("room_state")
    .select("disrupted")
    .eq("room_id", player.room_id)
    .maybeSingle();
  if (rs?.disrupted) {
    return NextResponse.json(
      { error: "This room is already disrupted." },
      { status: 409 },
    );
  }

  await sb
    .from("room_state")
    .update({ disrupted: true })
    .eq("room_id", player.room_id);

  // Consume one disrupt for this game.
  await sb
    .from("player_secrets")
    .update({ disruptor_used_game: used + 1 })
    .eq("player_id", player.id);

  return NextResponse.json({ ok: true, usesLeft: Math.max(0, cap - (used + 1)) });
}
