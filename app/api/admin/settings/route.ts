import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const sb = getAdminClient();

  // Role counts -> settings table.
  const settingsUpdate: Record<string, number> = {};
  for (const key of ["spy", "escort", "analyst", "disruptor"] as const) {
    if (body[key] !== undefined) {
      settingsUpdate[key] = clampInt(body[key], 0, 50, 0);
    }
  }
  if (Object.keys(settingsUpdate).length > 0) {
    await sb.from("settings").update(settingsUpdate).eq("id", 1);
  }

  // Round settings -> game_state table.
  const gameUpdate: Record<string, number> = {};
  if (body.roundCount !== undefined) {
    gameUpdate.round_count = clampInt(body.roundCount, 1, 20, 3);
  }
  if (body.roundDurationSeconds !== undefined) {
    gameUpdate.round_duration_seconds = clampInt(
      body.roundDurationSeconds,
      30,
      7200,
      600,
    );
  }
  if (Object.keys(gameUpdate).length > 0) {
    await sb.from("game_state").update(gameUpdate).eq("id", 1);
  }

  const { data: settings } = await sb
    .from("settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  const { data: game } = await sb
    .from("game_state")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return NextResponse.json({ ok: true, settings, game });
}
