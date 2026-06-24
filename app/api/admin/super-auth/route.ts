import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function superPassword(): string {
  return (process.env.SUPER_ADMIN_PASSWORD || "").trim();
}

/** Tells the client whether a super-admin password is configured at all. */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  return NextResponse.json({ configured: superPassword().length > 0 });
}

/** Validates a submitted password against SUPER_ADMIN_PASSWORD. */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const pw = superPassword();
  // No password configured -> the super dashboard is open to any host.
  if (!pw) {
    return NextResponse.json({ ok: true, configured: false });
  }

  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if ((body.password ?? "") !== pw) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }
  return NextResponse.json({ ok: true, configured: true });
}
