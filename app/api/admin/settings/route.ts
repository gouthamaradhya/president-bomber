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

  // Current game state (needed to cap disruptor uses at the round count).
  const { data: currentGame } = await sb
    .from("game_state")
    .select("round_count")
    .eq("id", 1)
    .maybeSingle();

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

  // The number of rounds in effect after any update above.
  const effectiveRoundCount =
    gameUpdate.round_count ?? currentGame?.round_count ?? 3;

  // Role counts + usage limits -> settings table.
  const settingsUpdate: Record<string, number> = {};
  for (const key of ["spy", "escort", "analyst", "disruptor"] as const) {
    if (body[key] !== undefined) {
      settingsUpdate[key] = clampInt(body[key], 0, 50, 0);
    }
  }
  if (body.analystUsesPerRound !== undefined) {
    settingsUpdate.analyst_uses_per_round = clampInt(
      body.analystUsesPerRound,
      0,
      50,
      3,
    );
  }
  if (body.bodyguardUsesPerRound !== undefined) {
    settingsUpdate.escort_uses_per_round = clampInt(
      body.bodyguardUsesPerRound,
      0,
      50,
      1,
    );
  }
  if (body.disruptorUsesPerGame !== undefined) {
    // A disruptor can disrupt at most once per round, so cap at round_count.
    settingsUpdate.disruptor_uses_per_game = clampInt(
      body.disruptorUsesPerGame,
      0,
      effectiveRoundCount,
      1,
    );
  } else if (gameUpdate.round_count !== undefined) {
    // Round count shrank: make sure a previously-saved disruptor cap still fits.
    const { data: cur } = await sb
      .from("settings")
      .select("disruptor_uses_per_game")
      .eq("id", 1)
      .maybeSingle();
    const stored = cur?.disruptor_uses_per_game ?? 0;
    if (stored > effectiveRoundCount) {
      settingsUpdate.disruptor_uses_per_game = effectiveRoundCount;
    }
  }
  if (Object.keys(settingsUpdate).length > 0) {
    await sb.from("settings").update(settingsUpdate).eq("id", 1);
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
