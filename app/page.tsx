"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "@/lib/session";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getToken() ? "/play" : "/register");
  }, [router]);

  return (
    <main className="grid min-h-dvh place-items-center">
      <p className="text-muted">Loading…</p>
    </main>
  );
}
