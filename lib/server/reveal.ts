import { getAdminClient } from "@/lib/supabase/admin";
import { determineWinner } from "@/lib/game/winner";
import type { Team } from "@/lib/game/types";

export interface RevealData {
  president: { name: string; room: number | null } | null;
  bomber: { name: string; room: number | null } | null;
  presidentEscorts: string[];
  bomberEscorts: string[];
  sameRoom: boolean;
  winner: Team;
}

/** Computes the end-game reveal data from current DB state. */
export async function computeReveal(): Promise<RevealData> {
  const sb = getAdminClient();

  const [{ data: players }, { data: secrets }, { data: attachments }] =
    await Promise.all([
      sb.from("players").select("id, first_name, last_name, room_id"),
      sb.from("player_secrets").select("player_id, role"),
      sb.from("escort_attachments").select("escort_player_id, target_player_id, active"),
    ]);

  const nameOf = new Map<string, string>();
  const roomOf = new Map<string, number | null>();
  for (const p of players ?? []) {
    nameOf.set(p.id, `${p.first_name} ${p.last_name}`);
    roomOf.set(p.id, p.room_id);
  }

  const presidentId =
    (secrets ?? []).find((s) => s.role === "president")?.player_id ?? null;
  const bomberId =
    (secrets ?? []).find((s) => s.role === "bomber")?.player_id ?? null;

  const presidentRoom = presidentId ? (roomOf.get(presidentId) ?? null) : null;
  const bomberRoom = bomberId ? (roomOf.get(bomberId) ?? null) : null;

  const activeAttachments = (attachments ?? []).filter(
    (a) => a.active && a.target_player_id,
  );
  // Only bodyguards who are in the SAME room as their VIP actually protect them.
  const guardsFor = (
    targetId: string | null,
    targetRoom: number | null,
  ): string[] =>
    targetId
      ? activeAttachments
          .filter(
            (a) =>
              a.target_player_id === targetId &&
              roomOf.get(a.escort_player_id) === targetRoom,
          )
          .map((a) => nameOf.get(a.escort_player_id) ?? "Unknown")
      : [];

  const presidentEscorts = guardsFor(presidentId, presidentRoom);
  const bomberEscorts = guardsFor(bomberId, bomberRoom);

  const winner = determineWinner({
    presidentRoom,
    bomberRoom,
    presidentGuards: presidentEscorts.length,
    bomberGuards: bomberEscorts.length,
  });

  return {
    president: presidentId
      ? { name: nameOf.get(presidentId) ?? "Unknown", room: presidentRoom }
      : null,
    bomber: bomberId
      ? { name: nameOf.get(bomberId) ?? "Unknown", room: bomberRoom }
      : null,
    presidentEscorts,
    bomberEscorts,
    sameRoom:
      presidentRoom != null && bomberRoom != null && presidentRoom === bomberRoom,
    winner,
  };
}
