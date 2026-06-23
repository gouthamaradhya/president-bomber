import { getAdminClient } from "./supabase/admin";
import type { Team } from "./game/types";

export interface AuthedPlayer {
  id: string;
  first_name: string;
  last_name: string;
  room_id: number | null;
  is_leader: boolean;
  leader_team: Team | null;
  email: string;
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.toLowerCase());
}

/** Resolve a session token to a player (joined with their private email). */
export async function getPlayerByToken(
  token: string | null,
): Promise<AuthedPlayer | null> {
  if (!token) return null;
  const sb = getAdminClient();
  const { data: auth } = await sb
    .from("player_auth")
    .select("player_id, email")
    .eq("session_token", token)
    .maybeSingle();
  if (!auth) return null;
  const { data: player } = await sb
    .from("players")
    .select("id, first_name, last_name, room_id, is_leader, leader_team")
    .eq("id", auth.player_id)
    .maybeSingle();
  if (!player) return null;
  return { ...player, email: auth.email } as AuthedPlayer;
}

export function tokenFromRequest(req: Request): string | null {
  return req.headers.get("x-session-token");
}

/** Returns the player if they are an authenticated admin, else null. */
export async function requireAdmin(req: Request): Promise<AuthedPlayer | null> {
  const player = await getPlayerByToken(tokenFromRequest(req));
  if (!player || !isAdminEmail(player.email)) return null;
  return player;
}
