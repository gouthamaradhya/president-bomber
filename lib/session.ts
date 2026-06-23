"use client";

const TOKEN_KEY = "pb_session_token";
const PLAYER_KEY = "pb_player_id";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setSession(token: string, playerId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(PLAYER_KEY, playerId);
}

export function getPlayerId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PLAYER_KEY);
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(PLAYER_KEY);
}

/** fetch wrapper that attaches the session token header and parses JSON. */
export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const token = getToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-session-token": token ?? "",
      ...(options.headers ?? {}),
    },
    cache: "no-store",
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    data = {} as T;
  }
  return { ok: res.ok, status: res.status, data };
}
