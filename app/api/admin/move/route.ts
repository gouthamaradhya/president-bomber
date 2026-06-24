import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let body: {
    playerId?: string;
    roomId?: number;
    override?: boolean;
    silent?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const playerId = body.playerId;
  const roomId = Number(body.roomId);
  // The projector dashboard moves players "silently": it must never reveal who
  // is a bodyguard, so it auto-overrides the separation guard and gets no
  // escort details back.
  const silent = !!body.silent;
  const override = silent || !!body.override;
  if (!playerId || (roomId !== 1 && roomId !== 2)) {
    return NextResponse.json({ error: "Invalid move." }, { status: 400 });
  }

  const sb = getAdminClient();

  // If this player is a Bodyguard actively protecting someone, moving them
  // alone would abandon their charge. Block it unless the host overrides; on
  // override the protection is broken (they can't guard across rooms).
  const { data: ownGuard } = await sb
    .from("escort_attachments")
    .select("target_player_id")
    .eq("escort_player_id", playerId)
    .eq("active", true)
    .maybeSingle();
  if (ownGuard?.target_player_id) {
    const { data: charge } = await sb
      .from("players")
      .select("first_name, last_name, room_id")
      .eq("id", ownGuard.target_player_id)
      .maybeSingle();
    const wouldSeparate = !!charge && charge.room_id !== roomId;
    if (wouldSeparate && !override) {
      return NextResponse.json(
        {
          error: "bodyguard-separation",
          needsOverride: true,
          chargeName: charge
            ? `${charge.first_name} ${charge.last_name}`
            : "their charge",
        },
        { status: 409 },
      );
    }
    if (wouldSeparate && override) {
      await sb
        .from("escort_attachments")
        .update({ active: false, updated_at: new Date().toISOString() })
        .eq("escort_player_id", playerId);
    }
  }

  const { error } = await sb
    .from("players")
    .update({ room_id: roomId })
    .eq("id", playerId);
  if (error) {
    return NextResponse.json({ error: "Could not move player." }, { status: 500 });
  }

  // A Bodyguard sticks with whoever they're protecting: if this player is being
  // guarded, drag their active bodyguard(s) into the same room automatically.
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

  // Silent (projector) moves must not leak who a bodyguard is.
  if (silent) return NextResponse.json({ ok: true });
  return NextResponse.json({ ok: true, movedEscorts });
}
