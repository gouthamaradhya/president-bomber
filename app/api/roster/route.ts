import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPlayerByToken, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Players in the caller's current room (excluding themselves). Names only. */
export async function GET(request: Request) {
  const player = await getPlayerByToken(tokenFromRequest(request));
  if (!player) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  if (!player.room_id) {
    return NextResponse.json({ roomId: null, players: [] });
  }

  const sb = getAdminClient();
  const { data } = await sb
    .from("players")
    .select("id, first_name, last_name")
    .eq("room_id", player.room_id)
    .eq("is_admin", false)
    .neq("id", player.id)
    .order("first_name");

  return NextResponse.json({
    roomId: player.room_id,
    players: (data ?? []).map((p) => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
    })),
  });
}
