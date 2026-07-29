"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setSession } from "@/lib/session";
import { RulesSheet, type RulesConfig } from "@/components/RulesPanel";

const EMAIL_RE = /^[^@\s]+@nokia\.com$/i;

export default function RegisterPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [rulesConfig, setRulesConfig] = useState<RulesConfig>({});

  useEffect(() => {
    if (getToken()) router.replace("/play");
  }, [router]);

  useEffect(() => {
    api<RulesConfig>("/api/rules-config").then((r) => {
      if (r.ok) setRulesConfig(r.data);
    });
  }, []);

  const emailValid = EMAIL_RE.test(email.trim());
  const canSubmit = firstName.trim() && lastName.trim() && emailValid && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!canSubmit) return;
    setBusy(true);
    const r = await api<{
      error?: string;
      sessionToken: string;
      playerId: string;
    }>("/api/register", {
      method: "POST",
      body: JSON.stringify({ firstName, lastName, email }),
    });
    setBusy(false);
    if (!r.ok) {
      setError(r.data.error ?? "Could not register.");
      return;
    }
    setSession(r.data.sessionToken, r.data.playerId);
    router.replace("/play");
  }

  const fieldCls =
    "w-full rounded-xl border border-border bg-surface-2 px-4 py-3 outline-none focus:border-accent placeholder:text-muted";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 p-6">
      {showRules && (
        <RulesSheet
          onClose={() => setShowRules(false)}
          config={rulesConfig}
        />
      )}

      <header className="text-center">
        <h1 className="text-3xl font-black tracking-tight">
          King <span className="text-team-red">&amp;</span> Assassin
        </h1>
        <p className="mt-2 text-sm text-muted">
          Register to join the game. A Nokia email is required.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted">First name</label>
            <input
              className={fieldCls}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Jane"
              autoComplete="given-name"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Last name</label>
            <input
              className={fieldCls}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Doe"
              autoComplete="family-name"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Nokia email</label>
          <input
            className={fieldCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane.doe@nokia.com"
            inputMode="email"
            autoComplete="email"
          />
          {email.length > 0 && !emailValid && (
            <p className="mt-1 text-xs text-team-red">
              Must be a valid @nokia.com address.
            </p>
          )}
        </div>

        {error && <p className="text-sm text-team-red">{error}</p>}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-xl bg-accent px-4 py-4 text-lg font-bold text-black disabled:opacity-40"
        >
          {busy ? "Joining…" : "Join the game"}
        </button>
      </form>

      <button
        onClick={() => setShowRules(true)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold"
      >
        New here? Read how to play
      </button>

      <p className="text-center text-xs text-muted">
        Already registered on this device? You&apos;ll be taken straight to your
        card.
      </p>

      <footer className="mt-2 text-center text-xs text-muted">
        © {new Date().getFullYear()} Goutham
      </footer>
    </main>
  );
}
