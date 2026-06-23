import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let body: { playerId?: string; roomId?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const playerId = body.playerId;
  const roomId = Number(body.roomId);
  if (!playerId || (roomId !== 1 && roomId !== 2)) {
    return NextResponse.json({ error: "Invalid move." }, { status: 400 });
  }

  const sb = getAdminClient();
  const { error } = await sb
    .from("players")
    .update({ room_id: roomId })
    .eq("id", playerId);
  if (error) {
    return NextResponse.json({ error: "Could not move player." }, { status: 500 });
  }

  // An Escort sticks with whoever they're protecting: if this player is being
  // escorted, drag their active escort(s) into the same room automatically.
  const { data: attachments } = await sb
    .from("escort_attachments")
    .select("escort_player_id")
    .eq("target_player_id", playerId)
    .eq("active", true);

  const escortIds = (attachments ?? []).map((a) => a.escort_player_id);
  let movedEscorts: string[] = [];
  if (escortIds.length > 0) {
    await sb.from("players").update({ room_id: roomId }).in("id", escortIds);
    const { data: escortPlayers } = await sb
      .from("players")
      .select("first_name, last_name")
      .in("id", escortIds);
    movedEscorts = (escortPlayers ?? []).map(
      (p) => `${p.first_name} ${p.last_name}`,
    );
  }

  return NextResponse.json({ ok: true, movedEscorts });
}
