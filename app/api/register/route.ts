import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^@\s]+@nokia\.com$/i;

export async function POST(request: Request) {
  let body: { firstName?: string; lastName?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const firstName = String(body.firstName ?? "").trim();
  const lastName = String(body.lastName ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();

  if (!firstName || !lastName) {
    return NextResponse.json(
      { error: "First name and last name are required." },
      { status: 400 },
    );
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "A valid @nokia.com email address is required." },
      { status: 400 },
    );
  }

  let sb;
  try {
    sb = getAdminClient();
  } catch {
    return NextResponse.json(
      { error: "Server is not configured. Set Supabase environment variables." },
      { status: 500 },
    );
  }

  const admin = isAdminEmail(email);

  // Returning player? Let them rejoin with their existing token at any time.
  const { data: existing } = await sb
    .from("player_auth")
    .select("player_id, session_token")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    await sb
      .from("players")
      .update({ first_name: firstName, last_name: lastName, is_admin: admin })
      .eq("id", existing.player_id);
    return NextResponse.json({
      sessionToken: existing.session_token,
      playerId: existing.player_id,
      returning: true,
      isAdmin: admin,
    });
  }

  // New (non-admin) registration is only allowed while in the lobby. Hosts can
  // register at any time so they can reach the dashboard mid-game.
  const { data: game } = await sb
    .from("game_state")
    .select("status")
    .eq("id", 1)
    .maybeSingle();
  if (!admin && game && game.status !== "lobby") {
    return NextResponse.json(
      { error: "The game has already started. Ask the host to add you." },
      { status: 409 },
    );
  }

  const token = randomBytes(32).toString("hex");
  const { data: player, error } = await sb
    .from("players")
    .insert({ first_name: firstName, last_name: lastName, is_admin: admin })
    .select("id")
    .single();
  if (error || !player) {
    return NextResponse.json({ error: "Could not register." }, { status: 500 });
  }

  const { error: authErr } = await sb
    .from("player_auth")
    .insert({ player_id: player.id, email, session_token: token });
  if (authErr) {
    await sb.from("players").delete().eq("id", player.id);
    return NextResponse.json({ error: "Could not register." }, { status: 500 });
  }

  // Ensure a secrets row exists so later updates are simple upserts.
  await sb.from("player_secrets").upsert({ player_id: player.id, role: "none" });

  return NextResponse.json({
    sessionToken: token,
    playerId: player.id,
    returning: false,
    isAdmin: admin,
  });
}
