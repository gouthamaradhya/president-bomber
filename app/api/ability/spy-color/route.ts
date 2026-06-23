import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPlayerByToken, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const player = await getPlayerByToken(tokenFromRequest(request));
  if (!player) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let body: { color?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const color = body.color;
  if (color !== "red" && color !== "blue") {
    return NextResponse.json({ error: "Choose red or blue." }, { status: 400 });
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
    .select("role")
    .eq("player_id", player.id)
    .maybeSingle();
  if (!secret || secret.role !== "spy") {
    return NextResponse.json(
      { error: "Only a Spy can do this." },
      { status: 403 },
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

  await sb
    .from("player_secrets")
    .update({ spy_fake_color: color })
    .eq("player_id", player.id);

  return NextResponse.json({ ok: true, color });
}
