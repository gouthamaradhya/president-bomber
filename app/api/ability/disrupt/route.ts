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
    .select("role")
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

  return NextResponse.json({ ok: true });
}
