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

  return NextResponse.json({ ok: true });
}
